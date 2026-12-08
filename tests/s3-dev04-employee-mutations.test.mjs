import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const mutationSource = compile((await readFile(new URL('../lib/employee-mutations.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const { handleCreateEmployeeRequest, handleUpdateEmployeeRequest } = await import(uri(mutationSource));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'user', rights = ['add_employee', 'edit_employee']) => ({
  userId: '11111111-1111-4111-8111-111111111111',
  role,
  modules: [{ code: 'human_resources' }],
  rights,
  unavailable: false,
});
const details = {
  firstName: 'Jose', lastName: 'Reyes', gender: 'M',
  hireDate: '2020-01-15', separationDate: '',
};
const request = (url, body, headers = {}) => new Request(`https://hope.example.test${url}`, {
  method: 'POST',
  headers: { origin: 'https://hope.example.test', 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const dependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  createEmployee: async () => {},
  updateEmployee: async () => true,
  ...overrides,
});

test('Employee creation requires the HR module and add_employee right', async () => {
  let writes = 0;
  const response = await handleCreateEmployeeRequest(request('/api/employee', { employeeNo: 'E-004', ...details }),
    dependencies({ getActor: async () => actor('user', ['edit_employee']), createEmployee: async () => { writes += 1; } }));
  assert.equal(response.status, 403);
  assert.equal(writes, 0);
});

test('User creation accepts no birth date and rejects a forged birth-date field', async () => {
  let created;
  const response = await handleCreateEmployeeRequest(request('/api/employee', { employeeNo: ' e-004 ', ...details }),
    dependencies({ getActor: async () => actor('user', ['add_employee']), createEmployee: async (input) => { created = input; } }));
  assert.equal(response.status, 201);
  assert.deepEqual(created, { employeeNo: 'E-004', ...details, separationDate: null });
  assert.equal('birthDate' in created, false);

  let writes = 0;
  const forged = await handleCreateEmployeeRequest(request('/api/employee', {
    employeeNo: 'E-005', ...details, birthDate: '1990-01-01',
  }), dependencies({ getActor: async () => actor('user', ['add_employee']), createEmployee: async () => { writes += 1; } }));
  assert.equal(forged.status, 400);
  assert.equal(writes, 0);
});

test('Admin creation validates and accepts a birth date without accepting generated fields', async () => {
  let created;
  const response = await handleCreateEmployeeRequest(request('/api/employee', {
    employeeNo: '00081', ...details, birthDate: '1990-01-01',
  }), dependencies({ getActor: async () => actor('admin', ['add_employee']), createEmployee: async (input) => { created = input; } }));
  assert.equal(response.status, 201);
  assert.deepEqual(created, { employeeNo: '00081', ...details, separationDate: null, birthDate: '1990-01-01' });
});

test('Employee creation rejects invalid identifiers, fields, and dates without writes', async () => {
  let writes = 0;
  for (const body of [
    { employeeNo: 'TOOLONG', ...details },
    { employeeNo: 'E-004', ...details, firstName: '   ' },
    { employeeNo: 'E-004', ...details, firstName: 'x'.repeat(16) },
    { employeeNo: 'E-004', ...details, gender: 'X' },
    { employeeNo: 'E-004', ...details, hireDate: '2020-02-30' },
    { employeeNo: 'E-004', ...details, separationDate: '2020-01-14' },
    { employeeNo: 'E-004', ...details, birthDate: '2021-01-01', hireDate: '2020-01-15' },
    { employeeNo: 'E-004', ...details, is_deleted: false },
  ]) {
    const isManager = Object.hasOwn(body, 'birthDate');
    const role = isManager ? 'admin' : 'user';
    const response = await handleCreateEmployeeRequest(request('/api/employee', body),
      dependencies({ getActor: async () => actor(role, ['add_employee']), createEmployee: async () => { writes += 1; } }));
    assert.equal(response.status, 400);
  }
  assert.equal(writes, 0);
});

test('Duplicate Employee No. returns a safe conflict response', async () => {
  const response = await handleCreateEmployeeRequest(request('/api/employee', { employeeNo: '00081', ...details }),
    dependencies({ createEmployee: async () => { throw { code: '23505', message: 'private database detail' }; } }));
  assert.equal(response.status, 409);
  assert.doesNotMatch(await response.text(), /private database detail/);
});

test('Employee edit keeps the route identifier immutable and a User cannot change birth date', async () => {
  let update;
  const response = await handleUpdateEmployeeRequest(request('/api/employee/e-004', details), 'e-004',
    dependencies({ getActor: async () => actor('user', ['edit_employee']), updateEmployee: async (...args) => { update = args; return true; } }));
  assert.equal(response.status, 200);
  assert.deepEqual(update, ['E-004', { ...details, separationDate: null }, 'user']);

  let writes = 0;
  const forged = await handleUpdateEmployeeRequest(request('/api/employee/E-004', { ...details, birthDate: '1990-01-01' }), 'E-004',
    dependencies({ getActor: async () => actor('user', ['edit_employee']), updateEmployee: async () => { writes += 1; return true; } }));
  assert.equal(forged.status, 400);
  assert.equal(writes, 0);
});

test('Admin Employee edit may update birth date and not employee identity', async () => {
  let update;
  const response = await handleUpdateEmployeeRequest(request('/api/employee/E-004', { ...details, birthDate: '1990-01-01' }), 'E-004',
    dependencies({ getActor: async () => actor('admin', ['edit_employee']), updateEmployee: async (...args) => { update = args; return true; } }));
  assert.equal(response.status, 200);
  assert.deepEqual(update, ['E-004', { ...details, separationDate: null, birthDate: '1990-01-01' }, 'admin']);
});

test('Employee update rejects invalid paths and stale rows without reporting success', async () => {
  let writes = 0;
  const malformed = await handleUpdateEmployeeRequest(request('/api/employee/bad!', details), 'bad!',
    dependencies({ updateEmployee: async () => { writes += 1; return true; } }));
  assert.equal(malformed.status, 404);
  const stale = await handleUpdateEmployeeRequest(request('/api/employee/E-004', details), 'E-004',
    dependencies({ updateEmployee: async () => false }));
  assert.equal(stale.status, 404);
  assert.equal(writes, 0);
});

test('Employee edits of inactive rows are refused for every role; active edits still save', async () => {
  for (const role of ['user', 'admin', 'superadmin']) {
    const body = role === 'user' ? details : { ...details, birthDate: '1990-01-01' };
    const rows = new Map([['E-004', { firstName: 'Jose', isDeleted: false, stamp: 'EDIT admin' }], ['E-009', { firstName: 'Ana', isDeleted: true, stamp: 'DELETE admin' }]]);
    const deps = dependencies({
      getActor: async () => actor(role, ['edit_employee']),
      updateEmployee: async (employeeNo, input) => {
        const row = rows.get(employeeNo);
        if (!row || row.isDeleted) return false;
        Object.assign(row, { firstName: input.firstName, stamp: 'EDIT actor' });
        return true;
      },
    });
    const refused = await handleUpdateEmployeeRequest(request('/api/employee/E-009', { ...body, firstName: 'Changed' }), 'E-009', deps);
    assert.equal(refused.status, 404, role);
    assert.match((await refused.json()).error, /Restore it before editing/);
    assert.deepEqual(rows.get('E-009'), { firstName: 'Ana', isDeleted: true, stamp: 'DELETE admin' });

    const saved = await handleUpdateEmployeeRequest(request('/api/employee/E-004', { ...body, firstName: 'Josefa' }), 'E-004', deps);
    assert.equal(saved.status, 200, role);
    assert.equal(rows.get('E-004').firstName, 'Josefa');
  }
});

test('Employee adapter applies the active-only edit filter for managers too', async () => {
  for (const role of ['admin', 'superadmin']) {
    const manager = await mockEmployeeServer({ role, rights: ['edit_employee'] });
    await manager.deps.updateEmployee('E-004', { ...details, separationDate: null, birthDate: '1990-01-01' }, role);
    assert.deepEqual(manager.state.calls[0].filters, [['empno', 'E-004'], ['is_deleted', false]]);
  }
});

test('Employee list hides Edit on inactive rows and the edit page refuses inactive employees', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  const edit = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/edit/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /employee\.recordStatus !== 'inactive' && <Link/);
  assert.match(edit, /if \(!employee \|\| employee\.recordStatus === 'inactive'\) notFound\(\);/);
});

async function mockEmployeeServer({ role = 'user', rights = ['add_employee', 'edit_employee'], result = { data: { empno: 'E-004' }, error: null } } = {}) {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { access: { ...actor(role, rights), unavailable: false }, calls: [], result };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__employeeMutationServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      let recorded = false;
      const record = () => {
        if (!recorded) {
          globalThis.__employeeMutationServer.calls.push(call);
          recorded = true;
        }
      };
      const query = {
        select(columns) { call.columns = columns; return this; },
        insert(values) { call.insert = values; record(); return Promise.resolve({ error: null }); },
        update(values) { call.update = values; record(); return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        async maybeSingle() { record(); return globalThis.__employeeMutationServer.result; },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const source = (await readFile(new URL('../lib/employee-mutations-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__employeeMutationServer = state;
  const { employeeMutationDependencies } = await import(uri(compile(source)));
  return { state, deps: employeeMutationDependencies() };
}

test('Employee server adapter strips User birth-date writes and reads', async () => {
  const user = await mockEmployeeServer({ role: 'user' });
  await user.deps.createEmployee({ employeeNo: 'E-004', ...details, separationDate: null });
  assert.deepEqual(user.state.calls[0].insert, {
    empno: 'E-004', firstname: 'Jose', lastname: 'Reyes', gender: 'M', birthdate: null,
    hiredate: '2020-01-15', sepdate: null,
  });

  await user.deps.updateEmployee('E-004', { ...details, separationDate: null }, 'user');
  assert.deepEqual(user.state.calls[1].update, {
    firstname: 'Jose', lastname: 'Reyes', gender: 'M', hiredate: '2020-01-15', sepdate: null,
  });
  assert.deepEqual(user.state.calls[1].filters, [['empno', 'E-004'], ['is_deleted', false]]);

  user.state.result = { data: { empno: 'E-004', firstname: 'Jose', lastname: 'Reyes', gender: 'M', hiredate: '2020-01-15', sepdate: null }, error: null };
  const record = await user.deps.getEmployeeForEdit('E-004', 'user');
  assert.equal(record.birthDate, undefined);
  assert.equal(user.state.calls[2].table, 'employee_active');
  assert.equal(user.state.calls[2].columns.includes('birthdate'), false);
});

test('Employee server adapter returns birth date only to Admin/Superadmin', async () => {
  const manager = await mockEmployeeServer({ role: 'admin', rights: ['add_employee', 'edit_employee'] });
  await manager.deps.createEmployee({ employeeNo: 'E-004', ...details, separationDate: null, birthDate: '1990-01-01' });
  assert.equal(manager.state.calls[0].insert.birthdate, '1990-01-01');

  manager.state.result = { data: { empno: 'E-004', firstname: 'Jose', lastname: 'Reyes', gender: 'M', birthdate: '1990-01-01', hiredate: '2020-01-15', sepdate: null, is_deleted: false, stamp: 'CREATED system' }, error: null };
  const record = await manager.deps.getEmployeeForEdit('E-004', 'admin');
  assert.equal(record.birthDate, '1990-01-01');
  assert.equal(manager.state.calls[1].table, 'employee');
  assert.match(manager.state.calls[1].columns, /birthdate/);
});

test('Employee form and page gate birth date and edit actions', async () => {
  const form = await readFile(new URL('../app/erp/modules/human-resources/employee-form.tsx', import.meta.url), 'utf8');
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  assert.match(form, /isManager &&/);
  assert.match(page, /rights\.includes\('add_employee'\)/);
  assert.match(page, /rights\.includes\('edit_employee'\)/);
  assert.match(page, /employees\/\$\{encodeURIComponent\(employee\.employeeNo\)\}\/edit/);
  assert.match(page, /Employee \{notice\} successfully\./);
});

test('Separation before hire and birth after hire are refused with specific messages on create and edit', async () => {
  let writes = 0;
  const deps = dependencies({
    getActor: async () => actor('admin', ['add_employee', 'edit_employee']),
    createEmployee: async () => { writes += 1; },
    updateEmployee: async () => { writes += 1; return true; },
  });
  const created = await handleCreateEmployeeRequest(request('/api/employee', {
    employeeNo: 'E-004', ...details, birthDate: '', separationDate: '2020-01-14',
  }), deps);
  assert.equal(created.status, 400);
  assert.deepEqual(await created.json(), { error: 'Separation date cannot be before the hire date.' });
  const edited = await handleUpdateEmployeeRequest(request('/api/employee/E-004', {
    ...details, birthDate: '', separationDate: '2019-12-31',
  }), 'E-004', deps);
  assert.equal(edited.status, 400);
  assert.deepEqual(await edited.json(), { error: 'Separation date cannot be before the hire date.' });
  const born = await handleCreateEmployeeRequest(request('/api/employee', {
    employeeNo: 'E-004', ...details, birthDate: '2021-01-01',
  }), deps);
  assert.deepEqual(await born.json(), { error: 'Birth date cannot be after the hire date.' });
  // Same-day separation is allowed.
  const sameDay = await handleCreateEmployeeRequest(request('/api/employee', {
    employeeNo: 'E-004', ...details, birthDate: '', separationDate: details.hireDate,
  }), deps);
  assert.equal(sameDay.status, 201);
  assert.equal(writes, 1);
});

test('Employee form checks the date order before sending', async () => {
  const form = await readFile(new URL('../app/erp/modules/human-resources/employee-form.tsx', import.meta.url), 'utf8');
  assert.match(form, /import \{ BIRTH_AFTER_HIRE_MESSAGE, SEPARATION_BEFORE_HIRE_MESSAGE \} from '@\/lib\/employee-mutations'/);
  assert.match(form, /details\.separationDate < details\.hireDate\s*\? SEPARATION_BEFORE_HIRE_MESSAGE/);
  assert.ok(form.indexOf('if (dateError)') < form.indexOf('await fetch('), 'date check runs before the request');
});
