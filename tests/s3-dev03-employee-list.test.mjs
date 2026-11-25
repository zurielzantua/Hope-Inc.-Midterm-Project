import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const listSource = compile(await readFile(new URL('../lib/employee-list.ts', import.meta.url), 'utf8'));
const { loadEmployeeList, handleEmployeeListRequest } = await import(uri(listSource));

const access = (role = 'user', rights = ['add_employee']) => ({
  userId: '11111111-1111-4111-8111-111111111111',
  role,
  modules: [{ code: 'human_resources' }],
  rights,
  unavailable: false,
});

test('Employee list hides soft-deleted rows and birth dates from Users', async () => {
  let query;
  const result = await loadEmployeeList({ recordStatus: 'inactive', employmentStatus: 'separated' }, {
    getAccess: async () => access('user', ['add_employee']),
    listEmployees: async (value) => {
      query = value;
      return [{ employeeNo: '00001', firstName: 'Test', lastName: 'User', gender: 'F', hireDate: '2020-01-01',
        separationDate: '2025-01-01', employmentStatus: 'separated' }];
    },
  });
  assert.equal(result.kind, 'ok');
  assert.deepEqual(query, {
    role: 'user', search: '', recordStatus: 'active', employmentStatus: 'separated',
    includeBirthDate: false, includeCurrentPosition: false,
  });
  assert.equal('birthDate' in result.employees[0], false);
});

test('Employee list derives PII/history gates from role and the exact View Job History right', async () => {
  let adminQuery;
  const manager = await loadEmployeeList({}, {
    getAccess: async () => access('admin', ['add_employee']),
    listEmployees: async (value) => { adminQuery = value; return []; },
  });
  assert.equal(manager.kind, 'ok');
  assert.equal(adminQuery.includeBirthDate, true);
  assert.equal(adminQuery.includeCurrentPosition, false);

  let viewerQuery;
  const viewer = await loadEmployeeList({}, {
    getAccess: async () => access('user', ['add_employee', 'view_job_history']),
    listEmployees: async (value) => { viewerQuery = value; return []; },
  });
  assert.equal(viewer.kind, 'ok');
  assert.equal(viewerQuery.includeBirthDate, false);
  assert.equal(viewerQuery.includeCurrentPosition, true);
});

test('Employee filters reject duplicate and malformed inputs before data access', async () => {
  let reads = 0;
  const deps = { getAccess: async () => access('admin'), listEmployees: async () => { reads += 1; return []; } };
  const duplicate = await handleEmployeeListRequest(
    new Request('https://hope.example.test/api/employee?q=Smith&q=Jones'), deps,
  );
  assert.equal(duplicate.status, 400);
  assert.equal(duplicate.headers.get('cache-control'), 'private, no-store');

  const invalid = await loadEmployeeList({ employmentStatus: 'terminated' }, deps);
  assert.equal(invalid.kind, 'invalid');
  assert.equal(reads, 0);
});

test('Employee list rejects missing HR module and database failures safely', async () => {
  let reads = 0;
  const forbidden = await loadEmployeeList({}, {
    getAccess: async () => ({ ...access('user'), modules: [{ code: 'customer' }] }),
    listEmployees: async () => { reads += 1; return []; },
  });
  assert.equal(forbidden.kind, 'forbidden');
  assert.equal(reads, 0);

  const unavailable = await handleEmployeeListRequest(new Request('https://hope.example.test/api/employee'), {
    getAccess: async () => { throw new Error('private database detail'); },
    listEmployees: async () => [],
  });
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /private database detail/);
});

async function mockEmployeeServer({ role = 'user', rights = ['add_employee'], employees = [], positions = [] } = {}) {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { access: { ...access(role, rights), unavailable: false }, calls: [], results: {
    employee: employees, employee_active: employees, employee_current_job: positions,
  } };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__employeeListServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns) { call.columns = columns; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        is(column, value) { call.filters.push([column, 'is', value]); return this; },
        not(column, operator, value) { call.filters.push([column, 'not', operator, value]); return this; },
        or(filter) { call.filter = filter; return this; },
        in(column, values) { call.filters.push([column, 'in', values]); return this; },
        order(column, options) { call.order = [column, options]; return this; },
        then(resolve, reject) {
          globalThis.__employeeListServer.calls.push(call);
          return Promise.resolve({ data: globalThis.__employeeListServer.results[table] ?? [], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const source = (await readFile(new URL('../lib/employee-list-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/employee-list'", `from '${uri(listSource)}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__employeeListServer = state;
  const { employeeListDependencies } = await import(uri(compile(source)));
  return { state, deps: employeeListDependencies() };
}

test('Employee User query omits birth date and excludes inactive rows before serialization', async () => {
  const employee = { empno: '00001', firstname: 'Test', lastname: 'User', gender: 'F', hiredate: '2020-01-01', sepdate: null };
  const { state, deps } = await mockEmployeeServer({ employees: [employee] });
  const rows = await deps.listEmployees({ role: 'user', search: '', recordStatus: 'active', employmentStatus: 'all', includeBirthDate: false, includeCurrentPosition: false });
  assert.equal(state.calls[0].table, 'employee_active');
  assert.equal(state.calls[0].columns.includes('birthdate'), false);
  assert.equal(state.calls[0].columns.includes('is_deleted'), false);
  assert.equal('birthDate' in rows[0], false);
  assert.equal('salary' in rows[0], false);
});

test('Manager query includes birth date and record metadata, then merges the authorized current-position view', async () => {
  const employee = { empno: '00001', firstname: 'Test', lastname: 'Manager', gender: 'F', birthdate: '1990-01-01',
    hiredate: '2020-01-01', sepdate: null, is_deleted: false, stamp: 'CREATED system' };
  const position = { empno: '00001', jobcode: 'MGR', jobdesc: 'Manager', deptcode: 'HRD', deptname: 'Human Resources', effdate: '2024-01-01' };
  const { state, deps } = await mockEmployeeServer({ role: 'admin', rights: ['view_job_history'], employees: [employee], positions: [position] });
  const rows = await deps.listEmployees({ role: 'admin', search: '', recordStatus: 'all', employmentStatus: 'all', includeBirthDate: true, includeCurrentPosition: true });
  assert.equal(state.calls[0].table, 'employee');
  assert.match(state.calls[0].columns, /birthdate/);
  assert.match(state.calls[0].columns, /is_deleted,stamp/);
  assert.equal(state.calls[1].table, 'employee_current_job');
  assert.deepEqual(state.calls[1].filters, [['empno', 'in', ['00001']]]);
  assert.equal(rows[0].birthDate, '1990-01-01');
  assert.equal(rows[0].currentJobCode, 'MGR');
  assert.equal(rows[0].currentDepartmentName, 'Human Resources');
  assert.equal('salary' in rows[0], false);
});

test('Employee API keeps role and right restrictions on direct requests', async () => {
  const employee = { empno: '00001', firstname: 'Test', lastname: 'User', gender: 'F', birthdate: '1990-01-01',
    hiredate: '2020-01-01', sepdate: null, is_deleted: false, stamp: 'ADD system' };
  const position = { empno: '00001', jobcode: 'MGR', jobdesc: 'Manager', deptcode: 'HRD', deptname: 'Human Resources', effdate: '2024-01-01' };

  const userEmployee = { empno: employee.empno, firstname: employee.firstname, lastname: employee.lastname,
    gender: employee.gender, hiredate: employee.hiredate, sepdate: employee.sepdate };
  const user = await mockEmployeeServer({ role: 'user', rights: [], employees: [userEmployee], positions: [position] });
  const userResponse = await handleEmployeeListRequest(new Request(
    'https://hope.example.test/api/employee?role=admin&recordStatus=inactive&includeBirthDate=true&includeCurrentPosition=true',
  ), user.deps);
  assert.equal(userResponse.status, 200);
  const userBody = await userResponse.json();
  assert.equal(userBody.recordStatus, 'active');
  assert.equal(userBody.canViewBirthDate, false);
  assert.equal(userBody.canViewJobHistory, false);
  assert.equal(user.state.calls[0].table, 'employee_active');
  assert.doesNotMatch(user.state.calls[0].columns, /birthdate|is_deleted|stamp/);
  assert.equal(user.state.calls.length, 1);
  assert.equal('birthDate' in userBody.employees[0], false);
  assert.equal('recordStatus' in userBody.employees[0], false);
  assert.equal('stamp' in userBody.employees[0], false);
  assert.equal('currentJobCode' in userBody.employees[0], false);

  const admin = await mockEmployeeServer({ role: 'admin', rights: [], employees: [employee], positions: [position] });
  const adminResponse = await handleEmployeeListRequest(new Request(
    'https://hope.example.test/api/employee?includeCurrentPosition=true',
  ), admin.deps);
  assert.equal(adminResponse.status, 200);
  const adminBody = await adminResponse.json();
  assert.equal(adminBody.employees[0].birthDate, '1990-01-01');
  assert.equal('currentJobCode' in adminBody.employees[0], false);
  assert.equal(admin.state.calls.length, 1);
  assert.equal(admin.state.calls[0].table, 'employee');
});

test('Current-position view is never queried without View Job History', async () => {
  const employee = { empno: '00001', firstname: 'Test', lastname: 'User', gender: 'F', hiredate: '2020-01-01', sepdate: null };
  const { state, deps } = await mockEmployeeServer({ employees: [employee] });
  const rows = await deps.listEmployees({ role: 'user', search: '', recordStatus: 'active', employmentStatus: 'all', includeBirthDate: false, includeCurrentPosition: false });
  assert.equal(state.calls.length, 1);
  assert.equal('currentJobCode' in rows[0], false);
});

test('Server adapter ignores caller-supplied role and history flags', async () => {
  const employee = { empno: '00001', firstname: 'Test', lastname: 'User', gender: 'F', hiredate: '2020-01-01', sepdate: null };
  const { state, deps } = await mockEmployeeServer({ role: 'user', rights: [], employees: [employee] });
  const rows = await deps.listEmployees({
    role: 'superadmin', search: '', recordStatus: 'all', employmentStatus: 'all',
    includeBirthDate: true, includeCurrentPosition: true,
  });
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0].table, 'employee_active');
  assert.doesNotMatch(state.calls[0].columns, /birthdate|is_deleted|stamp/);
  assert.equal('currentJobCode' in rows[0], false);
  assert.equal('birthDate' in rows[0], false);
});

test('Employee page reveals birth dates only for managers and history-derived fields only by right', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /canViewBirthDate &&/);
  assert.match(page, /canViewJobHistory &&/);
  assert.match(page, /Employment/);
  assert.match(page, /Separation Date/);
  assert.match(page, /employee\.separationDate/);
  assert.match(page, /Record Status/);
  assert.match(page, /Stamp/);
  const server = await readFile(new URL('../lib/employee-list-server.ts', import.meta.url), 'utf8');
  assert.match(server, /'empno,firstname,lastname,gender,hiredate,sepdate'/);
  assert.match(server, /employee_current_job/);
  assert.ok(!server.includes('salary'));
});
