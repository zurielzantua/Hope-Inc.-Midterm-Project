import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const listSource = compile(await readFile(new URL('../lib/job-list.ts', import.meta.url), 'utf8'));
const mutationSource = compile((await readFile(new URL('../lib/job-mutations.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const { loadJobList, handleJobListRequest } = await import(uri(listSource));
const { handleCreateJobRequest, handleUpdateJobRequest, handleJobStatusRequest } = await import(uri(mutationSource));

const actor = (role = 'user', rights = []) => ({
  userId: '11111111-1111-4111-8111-111111111111', role,
  modules: [{ code: 'human_resources' }], rights, unavailable: false,
});
const request = (url, body, headers = {}) => new Request(`https://hope.example.test${url}`, {
  method: body === undefined ? 'GET' : 'POST',
  headers: { origin: 'https://hope.example.test', 'content-type': 'application/json', ...headers },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
const mutationDependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor('admin', ['add_job', 'edit_job', 'delete_job']),
  createJob: async () => {},
  updateJob: async () => true,
  updateJobStatus: async () => true,
  ...overrides,
});

test('Job list forces active rows for Users and rejects missing HR access', async () => {
  let query;
  const result = await loadJobList({ search: ' mgr ', status: 'inactive' }, {
    getAccess: async () => actor('user', ['view_job_history']),
    listJobs: async (value) => { query = value; return [{ jobCode: 'MGR', description: 'Manager' }]; },
  });
  assert.equal(result.kind, 'ok');
  assert.deepEqual(query, { role: 'user', search: 'mgr', status: 'active' });

  let reads = 0;
  const forbidden = await loadJobList({}, {
    getAccess: async () => ({ ...actor('user', ['add_customer']), modules: [{ code: 'customer' }] }),
    listJobs: async () => { reads += 1; return []; },
  });
  assert.equal(forbidden.kind, 'forbidden');
  assert.equal(reads, 0);
});

test('Job list API rejects duplicate filters and returns private errors', async () => {
  const duplicate = await handleJobListRequest(new Request('https://hope.example.test/api/job?q=HR&q=IT'), {
    getAccess: async () => actor('admin'), listJobs: async () => [],
  });
  assert.equal(duplicate.status, 400);
  assert.equal(duplicate.headers.get('cache-control'), 'private, no-store');
  const unavailable = await handleJobListRequest(request('/api/job'), {
    getAccess: async () => { throw new Error('private db details'); }, listJobs: async () => [],
  });
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /private db details/);
});

test('Job search quotes filter syntax and searches code/description only', async () => {
  const { jobSearchFilter } = await import(uri(listSource));
  const filter = jobSearchFilter('A%"_');
  assert.match(filter, /^jobcode\.ilike\./);
  assert.match(filter, /jobdesc\.ilike\./);
  assert.ok(!filter.includes(',salary.'));
});

test('Job creation requires add_job and normalizes code/description', async () => {
  let inserted;
  const response = await handleCreateJobRequest(request('/api/job', { jobCode: ' mgr ', description: ' Manager ' }),
    mutationDependencies({ createJob: async (input) => { inserted = input; } }));
  assert.equal(response.status, 201);
  assert.deepEqual(inserted, { jobCode: 'MGR', description: 'Manager' });

  let writes = 0;
  const denied = await handleCreateJobRequest(request('/api/job', { jobCode: 'MGR', description: 'Manager' }),
    mutationDependencies({ getActor: async () => actor('user', ['edit_job']), createJob: async () => { writes += 1; } }));
  assert.equal(denied.status, 403);
  assert.equal(writes, 0);
});

test('Job creation rejects invalid codes, descriptions, and generated fields', async () => {
  let writes = 0;
  for (const body of [
    { jobCode: '', description: 'Manager' },
    { jobCode: 'ABCDE', description: 'Manager' },
    { jobCode: 'MGR', description: '   ' },
    { jobCode: 'MGR', description: 'x'.repeat(21) },
    { jobCode: 'MGR', description: 'Manager', stamp: 'forged' },
  ]) {
    const response = await handleCreateJobRequest(request('/api/job', body),
      mutationDependencies({ createJob: async () => { writes += 1; } }));
    assert.equal(response.status, 400);
  }
  assert.equal(writes, 0);
});

test('Duplicate Job Code returns a safe conflict response', async () => {
  const response = await handleCreateJobRequest(request('/api/job', { jobCode: 'MGR', description: 'Manager' }),
    mutationDependencies({ createJob: async () => { throw { code: '23505', message: 'private database detail' }; } }));
  assert.equal(response.status, 409);
  assert.doesNotMatch(await response.text(), /private database detail/);
});

test('Job edit keeps the route key immutable and rejects forged system fields', async () => {
  let update;
  const response = await handleUpdateJobRequest(request('/api/job/mgr', { description: 'Senior Manager' }), 'mgr',
    mutationDependencies({ updateJob: async (...args) => { update = args; return true; } }));
  assert.equal(response.status, 200);
  assert.deepEqual(update, ['MGR', { description: 'Senior Manager' }]);

  let writes = 0;
  const forged = await handleUpdateJobRequest(request('/api/job/MGR', { description: 'x', jobCode: 'VP', is_deleted: true }), 'MGR',
    mutationDependencies({ updateJob: async () => { writes += 1; return true; } }));
  assert.equal(forged.status, 400);
  assert.equal(writes, 0);
});

test('Job edits of inactive rows are refused for every role; active edits still save', async () => {
  for (const role of ['user', 'admin', 'superadmin']) {
    const rows = new Map([['MGR', { description: 'Manager', isDeleted: false, stamp: 'EDIT admin' }], ['OLD', { description: 'Legacy', isDeleted: true, stamp: 'DELETE admin' }]]);
    const deps = mutationDependencies({
      getActor: async () => actor(role, ['edit_job']),
      updateJob: async (code, input) => {
        const row = rows.get(code);
        if (!row || row.isDeleted) return false;
        Object.assign(row, input, { stamp: 'EDIT actor' });
        return true;
      },
    });
    const refused = await handleUpdateJobRequest(request('/api/job/OLD', { description: 'Renamed' }), 'OLD', deps);
    assert.equal(refused.status, 404, role);
    assert.match((await refused.json()).error, /Restore it before editing/);
    assert.deepEqual(rows.get('OLD'), { description: 'Legacy', isDeleted: true, stamp: 'DELETE admin' });

    const saved = await handleUpdateJobRequest(request('/api/job/MGR', { description: 'Senior Manager' }), 'MGR', deps);
    assert.equal(saved.status, 200, role);
    assert.equal(rows.get('MGR').description, 'Senior Manager');
  }
});

test('Job list hides Edit on inactive rows and the edit page refuses inactive jobs', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/jobs/page.tsx', import.meta.url), 'utf8');
  const edit = await readFile(new URL('../app/erp/modules/human-resources/jobs/[jobCode]/edit/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /canEdit && job\.status !== 'inactive' && <Link/);
  assert.match(edit, /if \(!job \|\| job\.status === 'inactive'\) notFound\(\);/);
});

test('Job soft delete requires delete_job; restore is manager-only and child conflicts are safe', async () => {
  let writes = 0;
  const deniedDelete = await handleJobStatusRequest(request('/api/job/MGR/status', { isDeleted: true }), 'MGR',
    mutationDependencies({ getActor: async () => actor('user', ['edit_job']), updateJobStatus: async () => { writes += 1; return true; } }));
  assert.equal(deniedDelete.status, 403);
  const deniedRestore = await handleJobStatusRequest(request('/api/job/MGR/status', { isDeleted: false }), 'MGR',
    mutationDependencies({ getActor: async () => actor('user', ['delete_job']), updateJobStatus: async () => { writes += 1; return true; } }));
  assert.equal(deniedRestore.status, 403);
  assert.equal(writes, 0);

  const blocked = await handleJobStatusRequest(request('/api/job/MGR/status', { isDeleted: true }), 'MGR',
    mutationDependencies({ updateJobStatus: async () => { throw {
      code: 'P0001', message: 'Cannot delete job row: 1 active related record(s) still exist.',
    }; } }));
  assert.equal(blocked.status, 409);
  assert.deepEqual(await blocked.json(), {
    code: 'ACTIVE_DEPENDENTS', message: 'This job has active Job History records and cannot be deactivated.',
  });
});

async function mockListServer({ role = 'user', result = { data: [], error: null } } = {}) {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { queries: [], access: { ...actor(role, ['add_job']), unavailable: false }, result };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__jobListServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns, options) { call.columns = columns; if (options) call.selectOptions = options; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        or(filter) { call.filter = filter; return this; },
        order(column, options) { call.order = [column, options]; globalThis.__jobListServer.queries.push(call); return Promise.resolve(globalThis.__jobListServer.result); },
        then(resolve, reject) { globalThis.__jobListServer.queries.push(call); return Promise.resolve(globalThis.__jobListServer.result).then(resolve, reject); },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const source = (await readFile(new URL('../lib/job-list-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/job-list'", `from '${uri(listSource)}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__jobListServer = state;
  const { jobListDependencies } = await import(uri(compile(source)));
  return { state, deps: jobListDependencies() };
}

test('Job data adapter uses active-only User view and manager Status/Stamp fields', async () => {
  const user = await mockListServer({ role: 'user' });
  await user.deps.listJobs({ role: 'user', status: 'active', search: '' });
  assert.equal(user.state.queries[0].table, 'job_active');
  assert.equal(user.state.queries[0].columns, 'jobcode,jobdesc');

  const admin = await mockListServer({ role: 'admin' });
  await admin.deps.listJobs({ role: 'admin', status: 'all', search: '' });
  assert.equal(admin.state.queries[0].table, 'job');
  assert.match(admin.state.queries[0].columns, /is_deleted,stamp/);
});

test('Job mutation adapter writes only business fields and guards the expected previous state', async () => {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const calls = [];
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__jobMutationServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        insert(values) { call.insert = values; globalThis.__jobMutationServer.calls.push(call); return Promise.resolve({ error: null }); },
        update(values) { call.update = values; globalThis.__jobMutationServer.calls.push(call); return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        select(columns) { call.columns = columns; return this; },
        async maybeSingle() { return { data: { jobcode: 'MGR' }, error: null }; },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const source = (await readFile(new URL('../lib/job-mutations-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__jobMutationServer = { calls, access: { ...actor('user', ['add_job', 'edit_job', 'delete_job']), unavailable: false } };
  const { jobMutationDependencies } = await import(uri(compile(source)));
  const deps = jobMutationDependencies();
  await deps.createJob({ jobCode: 'MGR', description: 'Manager' });
  await deps.updateJob('MGR', { description: 'Senior Manager' });
  await deps.updateJobStatus('MGR', true);
  assert.equal(calls[0].table, 'job');
  assert.deepEqual(calls[0].insert, { jobcode: 'MGR', jobdesc: 'Manager' });
  assert.deepEqual(calls[1].update, { jobdesc: 'Senior Manager' });
  assert.deepEqual(calls[1].filters, [['jobcode', 'MGR'], ['is_deleted', false]]);
  assert.deepEqual(calls[2].update, { is_deleted: true });
  assert.deepEqual(calls[2].filters, [['jobcode', 'MGR'], ['is_deleted', false]]);

  // Managers get the same active-only filter: an inactive row keeps its DELETE stamp.
  for (const role of ['admin', 'superadmin']) {
    globalThis.__jobMutationServer.access = { ...actor(role, ['edit_job']), unavailable: false };
    await deps.updateJob('MGR', { description: 'Senior Manager' });
    assert.deepEqual(calls.at(-1).filters, [['jobcode', 'MGR'], ['is_deleted', false]]);
  }
});

test('Jobs and Departments tabs link to implemented HR routes', async () => {
  const nav = await readFile(new URL('../app/erp/modules/human-resources/hr-section-navigation.tsx', import.meta.url), 'utf8');
  assert.match(nav, /\/erp\/modules\/human-resources/);
  assert.match(nav, /\/erp\/modules\/human-resources\/jobs/);
  const page = await readFile(new URL('../app/erp/modules/human-resources/jobs/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /rights\.includes\('add_job'\)/);
  assert.match(page, /rights\.includes\('edit_job'\)/);
  assert.match(page, /rights\.includes\('delete_job'\)/);
  assert.match(page, /const canRestore = isManager/);
});

test('Job list returns server-side status counts for managers only', async () => {
  let counted = 0;
  const deps = (role) => ({
    getAccess: async () => actor(role),
    listJobs: async () => [],
    countJobs: async ({ search }) => { counted += 1; assert.equal(search, 'mgr'); return { active: 5, inactive: 2 }; },
  });
  const admin = await loadJobList({ search: ' mgr ', status: 'active' }, deps('admin'));
  assert.deepEqual(admin.counts, { active: 5, inactive: 2, all: 7 });
  const user = await loadJobList({ search: 'mgr' }, deps('user'));
  assert.equal(user.counts, undefined);
  assert.equal(counted, 1);
  const failing = await loadJobList({}, { ...deps('superadmin'), countJobs: async () => { throw new Error('down'); } });
  assert.equal(failing.kind, 'unavailable');
});

test('Job count adapter uses exact head counts per status with the escaped search filter', async () => {
  const admin = await mockListServer({ role: 'admin', result: { count: 4, error: null } });
  assert.deepEqual(await admin.deps.countJobs({ search: 'x_y' }), { active: 4, inactive: 4 });
  assert.equal(admin.state.queries.length, 2);
  for (const query of admin.state.queries) {
    assert.equal(query.table, 'job');
    assert.deepEqual(query.selectOptions, { count: 'exact', head: true });
    assert.match(query.filter, /x\\\\_y/);
  }
  assert.deepEqual(admin.state.queries.map((query) => query.filters), [[['is_deleted', false]], [['is_deleted', true]]]);
});

test('Job page shows Active/Inactive/All tabs with counts instead of a status select', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/jobs/page.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /<select id="job-status"/);
  assert.match(page, /isManager && result\.counts && \(\s*<RecordStatusTabs/);
});

test('Job search filters as you type through the URL without a Search/Clear submit', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/jobs/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /import \{ ListSearch \} from '\.\.\/\.\.\/\.\.\/list-search';/);
  assert.match(page, /<ListSearch param="q" id="job-search"/);
  assert.match(page, /defaultValue=\{result\.filters\.search\}/);
  assert.doesNotMatch(page, /type="submit"/);
  assert.doesNotMatch(page, />\s*Clear\s*</);
  assert.match(page, /loadJobList\(\{ search: params\.q, status: params\.status \}/);
  const { listSearchHref } = await import(uri(compile(await readFile(new URL('../lib/list-search.ts', import.meta.url), 'utf8'))));
  assert.equal(listSearchHref('/erp/modules/human-resources/jobs', '?status=all&notice=updated', 'q', 'mgr'),
    '/erp/modules/human-resources/jobs?status=all&q=mgr');
});

test('Job row action says Delete (guide Fig. 9 callout 6), not Soft delete', async () => {
  const action = await readFile(new URL('../app/erp/modules/human-resources/job-status-action.tsx', import.meta.url), 'utf8');
  assert.match(action, /isDeleted \? 'Restore' : 'Delete'/);
  assert.doesNotMatch(action, /Soft delete'/);
});
