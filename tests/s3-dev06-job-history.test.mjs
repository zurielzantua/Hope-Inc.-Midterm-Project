import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const jobHistorySource = compile((await readFile(new URL('../lib/job-history.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const {
  handleCreateHistoryRequest,
  handleUpdateHistoryRequest,
  handleHistoryStatusRequest,
  loadJobHistoryPage,
  loadJobHistoryEditPage,
  isValidEffectiveDate,
  normalizeSalary,
} = await import(uri(jobHistorySource));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'user', rights = ['view_job_history', 'add_job_history', 'edit_job_history', 'delete_job_history']) => ({
  userId: '11111111-1111-4111-8111-111111111111',
  role,
  modules: [{ code: 'human_resources' }],
  rights,
  unavailable: false,
});
const input = { jobCode: 'pr1', departmentCode: 'it', effectiveDate: '2026-01-01', salary: '50000' };
const request = (body, headers = {}) => new Request('https://hope.example.test/api/history', {
  method: 'PATCH',
  headers: { origin: 'https://hope.example.test', 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const dependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  getEmployee: async () => ({ employeeNo: '00001', firstName: 'Test', lastName: 'Employee', recordStatus: 'active' }),
  listHistory: async () => [],
  getCurrentPosition: async () => null,
  listActiveJobs: async () => [],
  listActiveDepartments: async () => [],
  getHistoryForEdit: async () => null,
  getHistoryEditStatus: async () => 'active',
  isEmployeeActive: async () => true,
  isJobActive: async () => true,
  isDepartmentActive: async () => true,
  createHistory: async () => {},
  updateHistory: async () => true,
  updateHistoryStatus: async () => true,
  ...overrides,
});

test('Effective date and salary validation preserve exact decimal values', () => {
  assert.equal(isValidEffectiveDate('2024-02-29'), true);
  assert.equal(isValidEffectiveDate('2025-02-29'), false);
  assert.equal(isValidEffectiveDate('2026-13-01'), false);
  assert.equal(normalizeSalary('50000'), '50000.00');
  assert.equal(normalizeSalary('99999999.99'), '99999999.99');
  assert.equal(normalizeSalary('0'), '0.00');
  assert.equal(normalizeSalary('-1'), null);
  assert.equal(normalizeSalary('1.001'), null);
  assert.equal(normalizeSalary('100000000'), null);
});

test('Create requires add_job_history, active references, and one strict valid body', async () => {
  let created;
  const response = await handleCreateHistoryRequest(request(input), '00001',
    dependencies({ createHistory: async (...args) => { created = args; } }));
  assert.equal(response.status, 201);
  assert.deepEqual(created, ['00001', { jobCode: 'PR1', departmentCode: 'IT', effectiveDate: '2026-01-01', salary: '50000.00' }]);

  let writes = 0;
  const denied = await handleCreateHistoryRequest(request(input), '00001',
    dependencies({ getActor: async () => actor('user', ['view_job_history']), createHistory: async () => { writes += 1; } }));
  assert.equal(denied.status, 403);
  const extraField = await handleCreateHistoryRequest(request({ ...input, is_deleted: false }), '00001', dependencies());
  assert.equal(extraField.status, 400);
  const invalidParent = await handleCreateHistoryRequest(request(input), '00001',
    dependencies({ isDepartmentActive: async () => false, createHistory: async () => { writes += 1; } }));
  assert.equal(invalidParent.status, 409);
  assert.equal(writes, 0);
});

test('Concurrent duplicate effective dates return a safe conflict', async () => {
  const response = await handleCreateHistoryRequest(request(input), '00001', dependencies({
    createHistory: async () => { throw { code: '23505', detail: 'private row data' }; },
  }));
  assert.equal(response.status, 409);
  const text = await response.text();
  assert.match(JSON.parse(text).error, /one Job History entry on each effective date/);
  assert.doesNotMatch(text, /private row data/);
});

test('Database parent-lock errors stay private and map to a conflict', async () => {
  const response = await handleCreateHistoryRequest(request(input), '00001', dependencies({
    createHistory: async () => { throw { code: '23514', message: 'active_parent_required', detail: 'private employee data' }; },
  }));
  assert.equal(response.status, 409);
  const text = await response.text();
  assert.match(JSON.parse(text).message, /requires an active Employee, Job, and Department/);
  assert.doesNotMatch(text, /private employee data/);
});

test('Edit may preserve an unseen salary but cannot change it without View Job History', async () => {
  let update;
  const response = await handleUpdateHistoryRequest(request({ jobCode: 'pr2', departmentCode: 'it', effectiveDate: '2026-02-01' }),
    '00001', 'PR1', '2026-01-01', dependencies({
      getActor: async () => actor('user', ['edit_job_history']),
      updateHistory: async (...args) => { update = args; return true; },
    }));
  assert.equal(response.status, 200);
  assert.deepEqual(update, ['00001', 'PR1', '2026-01-01', {
    jobCode: 'PR2', departmentCode: 'IT', effectiveDate: '2026-02-01',
  }]);
  assert.deepEqual(await response.json(), { saved: true });

  let parentChecks = 0;
  let writes = 0;
  const forged = await handleUpdateHistoryRequest(request({ ...input, salary: '50000' }), '00001', 'PR1', '2026-01-01',
    dependencies({
      getActor: async () => actor('user', ['edit_job_history']),
      isEmployeeActive: async () => { parentChecks += 1; return true; },
      isJobActive: async () => { parentChecks += 1; return true; },
      isDepartmentActive: async () => { parentChecks += 1; return true; },
      updateHistory: async () => { writes += 1; return true; },
    }));
  assert.equal(forged.status, 403);
  assert.equal(parentChecks, 0);
  assert.equal(writes, 0);
});

test('Job History edits of inactive rows are refused for every role; active edits still save', async () => {
  for (const role of ['user', 'admin', 'superadmin']) {
    const rows = new Map([
      ['PR1|2026-01-01', { departmentCode: 'IT', isDeleted: false, stamp: 'EDIT admin' }],
      ['PR1|2025-01-01', { departmentCode: 'IT', isDeleted: true, stamp: 'DELETE admin' }],
    ]);
    const deps = dependencies({
      getActor: async () => actor(role),
      updateHistory: async (employeeNo, jobCode, effectiveDate, values) => {
        const row = rows.get(`${jobCode}|${effectiveDate}`);
        if (!row || row.isDeleted) return false;
        Object.assign(row, { departmentCode: values.departmentCode, stamp: 'EDIT actor' });
        return true;
      },
    });
    const refused = await handleUpdateHistoryRequest(request({ ...input, effectiveDate: '2025-01-01', departmentCode: 'hr' }),
      '00001', 'PR1', '2025-01-01', deps);
    assert.equal(refused.status, 404, role);
    assert.match((await refused.json()).error, /Restore it before editing/);
    assert.deepEqual(rows.get('PR1|2025-01-01'), { departmentCode: 'IT', isDeleted: true, stamp: 'DELETE admin' });

    const saved = await handleUpdateHistoryRequest(request({ ...input, departmentCode: 'hr' }), '00001', 'PR1', '2026-01-01', deps);
    assert.equal(saved.status, 200, role);
    assert.equal(rows.get('PR1|2026-01-01').departmentCode, 'HR');
  }
});

test('Job History edit page refuses inactive records for managers and allows active ones', async () => {
  for (const role of ['admin', 'superadmin']) {
    const page = (recordStatus) => loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
      getActor: async () => actor(role),
      getHistoryForEdit: async () => ({ jobCode: 'PR1', departmentCode: 'IT', effectiveDate: '2026-01-01', salary: '50000.00', recordStatus, stamp: 'DELETE admin' }),
    }));
    assert.equal((await page('inactive')).kind, 'not_found', role);
    assert.equal((await page('active')).kind, 'ok', role);
  }
  const listPage = await readFile(new URL('../app/erp/modules/human-resources/employee-history-timeline.tsx', import.meta.url), 'utf8');
  assert.match(listPage, /canEdit && record\.recordStatus !== 'inactive' && <Link/);
});

test('Job History adapter applies the active-only edit filter for every role', async () => {
  const { state, deps } = await mockJobHistoryServer({ role: 'admin' });
  await deps.updateHistory('00001', 'PR1', '2026-01-01', { jobCode: 'PR1', departmentCode: 'IT', effectiveDate: '2026-01-01' });
  const update = state.calls.find(({ update }) => update);
  assert.deepEqual(update.filters, [['empno', '00001'], ['jobcode', 'PR1'], ['effdate', '2026-01-01'], ['is_deleted', false]]);
});

test('Write validation rejects invalid dates, codes, salary, and cross-origin requests', async () => {
  for (const body of [
    { ...input, effectiveDate: '2026-02-30' },
    { ...input, jobCode: 'TOO-LONG' },
    { ...input, departmentCode: '' },
    { ...input, salary: '-1' },
    { ...input, salary: '1.001' },
  ]) {
    assert.equal((await handleCreateHistoryRequest(request(body), '00001', dependencies())).status, 400);
  }
  assert.equal((await handleCreateHistoryRequest(request(input, { origin: 'https://attacker.example' }), '00001', dependencies())).status, 403);
  assert.equal((await handleCreateHistoryRequest(request(input), 'bad!', dependencies())).status, 404);
});

test('Delete requires delete_job_history; restore is Admin/Superadmin only', async () => {
  let transition;
  const deleted = await handleHistoryStatusRequest(request({ isDeleted: true }), '00001', 'PR1', '2026-01-01',
    dependencies({ updateHistoryStatus: async (...args) => { transition = args; return true; } }));
  assert.equal(deleted.status, 200);
  assert.deepEqual(transition, ['00001', 'PR1', '2026-01-01', true]);

  const userRestore = await handleHistoryStatusRequest(request({ isDeleted: false }), '00001', 'PR1', '2026-01-01', dependencies());
  assert.equal(userRestore.status, 403);
  const managerRestore = await handleHistoryStatusRequest(request({ isDeleted: false }), '00001', 'PR1', '2026-01-01',
    dependencies({ getActor: async () => actor('admin', []) }));
  assert.equal(managerRestore.status, 200);
});

test('History and salary are not read without View Job History', async () => {
  let dataReads = 0;
  const result = await loadJobHistoryPage('00001', dependencies({
    getActor: async () => actor('user', ['add_job_history']),
    getEmployee: async () => { dataReads += 1; return null; },
    listHistory: async () => { dataReads += 1; return []; },
  }));
  assert.equal(result.kind, 'forbidden');
  assert.equal(dataReads, 0);
});

test('Edit-only page loads without history data while View alone cannot edit', async () => {
  let historyReads = 0;
  const editOnly = await loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
    getActor: async () => actor('user', ['edit_job_history']),
    getHistoryForEdit: async () => { historyReads += 1; return null; },
  }));
  assert.equal(editOnly.kind, 'ok');
  assert.equal('history' in editOnly.data, false);
  assert.equal(editOnly.data.canViewSalary, false);
  assert.deepEqual(editOnly.data.historyKey, { jobCode: 'PR1', effectiveDate: '2026-01-01' });
  assert.equal(historyReads, 0);

  const viewOnly = await loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
    getActor: async () => actor('user', ['view_job_history']),
    getHistoryForEdit: async () => { throw new Error('must not read'); },
  }));
  assert.equal(viewOnly.kind, 'forbidden');

  const unauthenticated = await loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
    getActor: async () => null,
    getEmployee: async () => { throw new Error('must not read'); },
    getHistoryForEdit: async () => { throw new Error('must not read'); },
  }));
  assert.equal(unauthenticated.kind, 'unauthenticated');

  const permitted = await loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
    getHistoryForEdit: async () => ({ jobCode: 'PR1', departmentCode: 'IT', effectiveDate: '2026-01-01', salary: '50000.00' }),
  }));
  assert.equal(permitted.kind, 'ok');
  assert.equal(permitted.data.canViewSalary, true);
});

test('Edit-only users get 404 for deleted or missing history rows without reading history details', async () => {
  for (const [status, kind] of [['inactive', 'not_found'], [null, 'not_found'], ['active', 'ok']]) {
    let detailReads = 0;
    const statusCalls = [];
    const page = await loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
      getActor: async () => actor('user', ['edit_job_history']),
      getHistoryForEdit: async () => { detailReads += 1; return null; },
      getHistoryEditStatus: async (...args) => { statusCalls.push(args); return status; },
    }));
    assert.equal(page.kind, kind, String(status));
    assert.equal(detailReads, 0);
    assert.deepEqual(statusCalls, [['00001', 'PR1', '2026-01-01']]);
    if (page.kind === 'ok') assert.equal('history' in page.data, false);
  }
  for (const role of ['admin', 'superadmin']) {
    const page = await loadJobHistoryEditPage('00001', 'PR1', '2026-01-01', dependencies({
      getActor: async () => actor(role, ['edit_job_history']),
      getHistoryEditStatus: async () => 'inactive',
    }));
    assert.equal(page.kind, 'not_found', role);
  }
});

test('Server status lookup reads only is_deleted and needs Edit Job History', async () => {
  const denied = await mockJobHistoryServer({ role: 'user', rights: ['view_job_history'] });
  await assert.rejects(denied.deps.getHistoryEditStatus('00001', 'PR1', '2026-01-01'), /Human Resources access is unavailable/);
  assert.equal(denied.state.calls.length, 0);

  const editor = await mockJobHistoryServer({ role: 'user', rights: ['edit_job_history'] });
  editor.state.singleRows.jobhistory = { is_deleted: true };
  assert.equal(await editor.deps.getHistoryEditStatus('00001', 'PR1', '2026-01-01'), 'inactive');
  assert.equal(editor.state.calls[0].table, 'jobhistory');
  assert.equal(editor.state.calls[0].columns, 'is_deleted');
  assert.deepEqual(editor.state.calls[0].filters, [['empno', '00001'], ['jobcode', 'PR1'], ['effdate', '2026-01-01']]);
  editor.state.singleRows.jobhistory = { is_deleted: false };
  assert.equal(await editor.deps.getHistoryEditStatus('00001', 'PR1', '2026-01-01'), 'active');
  editor.state.singleRows.jobhistory = null;
  assert.equal(await editor.deps.getHistoryEditStatus('00001', 'PR1', '2026-01-01'), null);
});

test('Current position marker follows the effective-date view, including legacy null departments', async () => {
  const record = {
    jobCode: 'PR1', jobDescription: 'Programmer', departmentCode: null,
    departmentName: null, effectiveDate: '2026-01-01', isCurrent: false, salary: '50000.00',
  };
  const result = await loadJobHistoryPage('00001', dependencies({
    listHistory: async () => [record],
    getCurrentPosition: async () => ({
      jobCode: 'PR1', jobDescription: 'Programmer', departmentCode: null,
      departmentName: null, effectiveDate: '2026-01-01',
    }),
  }));
  assert.equal(result.kind, 'ok');
  assert.equal(result.data.records[0].isCurrent, true);
});

async function mockJobHistoryServer({ role = 'user', rights = ['view_job_history'], rows = {} } = {}) {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { access: actor(role, rights), calls: [], rows, singleRows: {} };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__jobHistoryServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns) { call.columns = columns; return this; },
        insert(values) { call.insert = values; globalThis.__jobHistoryServer.calls.push(call); return Promise.resolve({ error: null }); },
        update(values) { call.update = values; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        in(column, values) { call.filters.push([column, 'in', values]); return this; },
        order(column, options) { call.order = [column, options]; return this; },
        async maybeSingle() {
          globalThis.__jobHistoryServer.calls.push(call);
          return { data: globalThis.__jobHistoryServer.singleRows[table] ?? null, error: null };
        },
        then(resolve, reject) {
          globalThis.__jobHistoryServer.calls.push(call);
          return Promise.resolve({ data: globalThis.__jobHistoryServer.rows[table] ?? [], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/job-history-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replaceAll("from '@/lib/job-history'", `from '${uri(jobHistorySource)}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__jobHistoryServer = state;
  const { jobHistoryDependencies } = await import(uri(compile(serverSource)));
  return { state, deps: jobHistoryDependencies() };
}

test('Job options and history labels read the job table jobdesc column', async () => {
  const { state, deps } = await mockJobHistoryServer({
    rows: {
      job_active: [{ jobcode: 'PR1', jobdesc: 'Programmer' }],
      jobhistory_active: [{ empno: '00001', jobcode: 'PR1', deptcode: null, effdate: '2026-01-01', salary: '50000.00' }],
    },
  });

  assert.deepEqual(await deps.listActiveJobs(), [{ jobCode: 'PR1', description: 'Programmer' }]);
  assert.equal(state.calls[0].columns, 'jobcode,jobdesc');

  state.calls.length = 0;
  const history = await deps.listHistory('00001');
  assert.equal(history[0].jobDescription, 'Programmer');
  assert.equal(state.calls.find(({ table }) => table === 'job_active').columns, 'jobcode,jobdesc');
});

test('Server edit query refuses direct calls without both Edit and View Job History', async () => {
  for (const rights of [['edit_job_history'], ['view_job_history']]) {
    const denied = await mockJobHistoryServer({ role: 'user', rights });
    await assert.rejects(denied.deps.getHistoryForEdit('00001', 'PR1', '2026-01-01'), /Human Resources access is unavailable/);
    assert.equal(denied.state.calls.length, 0);
  }

  const permitted = await mockJobHistoryServer({ role: 'user', rights: ['edit_job_history', 'view_job_history'] });
  permitted.state.singleRows.jobhistory_active = { jobcode: 'PR1', deptcode: 'IT', effdate: '2026-01-01', salary: '50000.00' };
  const visible = await permitted.deps.getHistoryForEdit('00001', 'PR1', '2026-01-01');
  assert.equal(visible.salary, '50000.00');
  assert.match(permitted.state.calls[0].columns, /salary/);
});

test('Server history list refuses direct calls without View Job History and derives salary columns itself', async () => {
  const denied = await mockJobHistoryServer({ role: 'user', rights: ['add_job_history'] });
  await assert.rejects(denied.deps.listHistory('00001'), /Human Resources access is unavailable/);
  assert.equal(denied.state.calls.length, 0);

  const permitted = await mockJobHistoryServer({ role: 'user', rights: ['view_job_history'] });
  await permitted.deps.listHistory('00001');
  assert.equal(permitted.state.calls[0].table, 'jobhistory_active');
  assert.match(permitted.state.calls[0].columns, /salary/);
});

test('Current-position view rows with no eligible assignment map to no current position', async () => {
  const denied = await mockJobHistoryServer({ role: 'user', rights: ['add_job_history'] });
  await assert.rejects(denied.deps.getCurrentPosition('00001'), /Human Resources access is unavailable/);
  assert.equal(denied.state.calls.length, 0);

  const { state, deps } = await mockJobHistoryServer();
  state.singleRows.employee_current_job = { jobcode: null, deptcode: null, effdate: null };
  assert.equal(await deps.getCurrentPosition('00001'), null);
});

test('Page renders timeline salary and actions behind the corresponding rights', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/history/page.tsx', import.meta.url), 'utf8');
  const timeline = await readFile(new URL('../app/erp/modules/human-resources/employee-history-timeline.tsx', import.meta.url), 'utf8');
  const form = await readFile(new URL('../app/erp/modules/human-resources/employee-history-form.tsx', import.meta.url), 'utf8');
  assert.match(page, /loadJobHistoryPage/);
  assert.match(page, /<EmployeeHistoryTimeline/);
  assert.match(timeline, /formatSalary\(record\.salary\)/);
  assert.match(timeline, /canEdit &&/);
  assert.match(timeline, /canDelete/);
  assert.match(form, /\(!isEdit \|\| canViewHistory\)/);
  assert.match(form, /Salary is not displayed without View Job History/);
  assert.match(form, /historyKey\?\.jobCode/);
});
