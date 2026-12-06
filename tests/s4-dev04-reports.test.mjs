import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const reportsSource = await readFile(new URL('../lib/reports.ts', import.meta.url), 'utf8');
const reportsModuleUri = uri(compile(reportsSource));
const reportsModule = await import(reportsModuleUri);
const { handleReportRequest, loadReportIndex, loadReportPage } = reportsModule;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'user', modules = ['reports'], rights = []) => ({
  userId: '11111111-1111-4111-8111-111111111111', role, modules: modules.map((code) => ({ code })), rights, unavailable: false,
});
const employees = [
  { employeeNo: '00001', firstName: 'Ana', lastName: 'Santos', gender: 'F', hireDate: '2020-01-01', separationDate: null },
  { employeeNo: '00003', firstName: 'Jose', lastName: 'Cruz', gender: 'M', hireDate: '2020-02-01', separationDate: '2025-01-01' },
];
const history = { employeeNo: '00001', employeeName: 'Ana Santos', records: [{
  effectiveDate: '2020-01-01', jobCode: 'PR1', jobDescription: 'Programmer', departmentCode: 'IT', departmentName: 'IT', salary: '48000.00', recordStatus: 'active', stamp: 'ADD system',
}] };
const deps = (overrides = {}) => ({
  getActor: async () => actor('user', ['reports'], ['product_master_list', 'active_employees', 'all_employees', 'employee_job_history']),
  listProducts: async () => [{ productCode: 'PR0001', description: 'Printer', unit: 'ea', currentPrice: '14.50' }],
  listEmployees: async (report) => report === 'active-employees' ? employees.filter((employee) => employee.separationDate === null) : employees,
  listHistoryEmployees: async () => [{ employeeNo: '00001', name: 'Ana Santos' }],
  getEmployeeHistory: async () => history,
  ...overrides,
});

test('Report index shows only report rights and withholds Job History without HR View rights', async () => {
  const user = actor('user', ['reports', 'human_resources'], ['product_master_list', 'employee_job_history']);
  const result = await loadReportIndex(deps({ getActor: async () => user }));
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.reports.map(({ code }) => code), ['product-master-list']);

  const withHistory = await loadReportIndex(deps({ getActor: async () => actor('user',
    ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']) }));
  assert.deepEqual(withHistory.reports.map(({ code }) => code), ['employee-job-history']);
});

test('Active Employees excludes separated staff; All Employees retains separated records', async () => {
  const active = await loadReportPage('active-employees', undefined, deps());
  assert.equal(active.kind, 'ok');
  assert.equal(active.report.rows.length, 1);
  assert.equal(active.report.rows[0].employeeNo, '00001');
  assert.ok(!active.report.columns.some(({ key }) => key === 'birthDate'));

  const all = await loadReportPage('all-employees', undefined, deps());
  assert.equal(all.kind, 'ok');
  assert.equal(all.report.rows.length, 2);
  assert.equal(all.report.rows[1].separationDate, '2025-01-01');
});

test('Job History requires a report right, HR module and View Job History before employee or salary reads', async () => {
  let reads = 0;
  const noView = await loadReportPage('employee-job-history', undefined, deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history']),
    listHistoryEmployees: async () => { reads += 1; return []; },
  }));
  assert.equal(noView.kind, 'forbidden');
  assert.equal(reads, 0);

  const selection = await loadReportPage('employee-job-history', undefined, deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']),
  }));
  assert.equal(selection.kind, 'select_employee');
  const selected = await loadReportPage('employee-job-history', '00001', deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']),
  }));
  assert.equal(selected.kind, 'ok');
  assert.equal(selected.report.rows[0].salary, '48000.00');
  assert.ok(!selected.report.columns.some(({ key }) => key === 'birthDate'));
  assert.equal((await loadReportPage('employee-job-history', 'invalid/employee', deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']),
  }))).kind, 'invalid');
});

test('Report API rejects unauthorized and incomplete Employee History requests', async () => {
  const denied = await handleReportRequest(new Request('https://hope.test/api/reports/product-master-list'),
    'product-master-list', deps({ getActor: async () => actor('user', ['reports'], []) }));
  assert.equal(denied.status, 403);
  const needsEmployee = await handleReportRequest(new Request('https://hope.test/api/reports/employee-job-history'),
    'employee-job-history', deps({ getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']) }));
  assert.equal(needsEmployee.status, 400);
  assert.equal((await handleReportRequest(new Request('https://hope.test/api/reports/employee-job-history?employee=00001&employee=00003'),
    'employee-job-history', deps({ getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']) }))).status, 400);
});

async function mockReportServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    access: actor('user', ['reports'], ['product_master_list', 'active_employees', 'all_employees']),
    calls: [],
    rows: {
      product_active: [{ prodcode: 'PR0001', description: 'Printer', unit: 'ea' }, { prodcode: 'PR0002', description: 'Paper', unit: 'pkg' }],
      employee_active: [{ empno: '00001', firstname: 'Ana', lastname: 'Santos', gender: 'F', hiredate: '2020-01-01', sepdate: null, is_deleted: false, stamp: 'ADD system' },
        { empno: '00003', firstname: 'Jose', lastname: 'Cruz', gender: 'M', hiredate: '2020-02-01', sepdate: '2025-01-01', is_deleted: false, stamp: 'EDIT system' }],
      employee: [{ empno: '00001', firstname: 'Ana', lastname: 'Santos', gender: 'F', hiredate: '2020-01-01', sepdate: null, is_deleted: false, stamp: 'ADD system' },
        { empno: '00003', firstname: 'Jose', lastname: 'Cruz', gender: 'M', hiredate: '2020-02-01', sepdate: '2025-01-01', is_deleted: false, stamp: 'EDIT system' },
        { empno: '00005', firstname: 'Mia', lastname: 'Deleted', gender: 'F', hiredate: '2020-03-01', sepdate: null, is_deleted: true, stamp: 'DELETE system' }],
    },
  };
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns) { call.columns = columns; return this; },
        eq(column, value) { call.filters.push(['eq', column, value]); return this; },
        is(column, value) { call.filters.push(['is', column, value]); return this; },
        in(column, values) { call.filters.push(['in', column, values]); return this; },
        order(column, options) { call.order = [...(call.order ?? []), [column, options]]; return this; },
        then(resolve, reject) {
          globalThis.__s4ReportServer.calls.push(call);
          let data = globalThis.__s4ReportServer.rows[table] ?? [];
          for (const [operator, column, value] of call.filters) {
            if (operator === 'is') data = data.filter((row) => row[column] === value);
            if (operator === 'in') data = data.filter((row) => value.includes(row[column]));
          }
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
    async rpc(name, args) {
      globalThis.__s4ReportServer.calls.push({ rpc: name, args });
      return { data: [{ prodcode: 'PR0001', unitprice: '14.50' }], error: null };
    },
  });`);
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4ReportServer.access;');
  const jobHistoryModule = uri(`export const jobHistoryDependencies = () => ({
    async getEmployee(employeeNo, role) { globalThis.__s4ReportServer.historyCalls.push(['employee', employeeNo, role]); return { employeeNo, firstName: 'Ana', lastName: 'Santos' }; },
    async listHistory(employeeNo) { globalThis.__s4ReportServer.historyCalls.push(['history', employeeNo]); return ${JSON.stringify(history.records)}; },
  });`);
  const priceModule = uri('export const normalizeUnitPrice = (value) => { if (typeof value !== "string" || !/^\\d+(?:\\.\\d{1,2})?$/.test(value)) return null; const [whole, fraction = ""] = value.split("."); return whole + "." + fraction.padEnd(2, "0"); };');
  const todayModule = uri('export const todayInManila = () => "2026-11-29";');
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const source = (await readFile(new URL('../lib/reports-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/job-history-server'", `from '${jobHistoryModule}'`)
    .replace("from '@/lib/price-history'", `from '${priceModule}'`)
    .replace("from '@/lib/price-history-server'", `from '${todayModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__s4ReportServer = { ...state, historyCalls: [] };
  const { reportDependencies } = await import(uri(compile(source)));
  return { state: globalThis.__s4ReportServer, dependencies: reportDependencies() };
}

test('Report adapters use current-price RPC, active views, and exclude birth dates', async () => {
  const { state, dependencies } = await mockReportServer();
  const products = await dependencies.listProducts();
  assert.deepEqual(products.map((row) => row.currentPrice), ['14.50', null]);
  const active = await dependencies.listEmployees('active-employees');
  assert.equal(active.length, 1);
  const all = await dependencies.listEmployees('all-employees');
  assert.equal(all.length, 2);
  assert.ok(state.calls.filter((call) => typeof call.table === 'string' && call.table.startsWith('employee'))
    .every((call) => !call.columns.includes('birthdate')));
  assert.ok(state.calls.some((call) => call.rpc === 'product_prices_as_of' && call.args.p_as_of === '2026-11-29'));

  state.access = actor('admin', ['reports'], ['active_employees', 'all_employees']);
  const callsBeforeManagerActive = state.calls.length;
  const managerActive = await dependencies.listEmployees('active-employees');
  assert.deepEqual(managerActive.map((row) => row.employeeNo), ['00001']);
  assert.equal(managerActive[0].recordStatus, 'Active');
  const managerActiveCall = state.calls.slice(callsBeforeManagerActive).find((call) => call.table === 'employee_active');
  assert.ok(managerActiveCall);
  assert.ok(managerActiveCall.columns.includes('is_deleted'));

  const callsBeforeManagerAll = state.calls.length;
  const managerAll = await dependencies.listEmployees('all-employees');
  assert.equal(managerAll.length, 3);
  assert.equal(managerAll.find((row) => row.employeeNo === '00005').recordStatus, 'Inactive');
  assert.ok(state.calls.slice(callsBeforeManagerAll).some((call) => call.table === 'employee'));

  state.access = actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']);
  const options = await dependencies.listHistoryEmployees();
  assert.equal(options[0].employeeNo, '00001');
  const data = await dependencies.getEmployeeHistory('00001');
  assert.equal(data.records[0].salary, '48000.00');
  assert.deepEqual(state.historyCalls, [['employee', '00001', 'user'], ['history', '00001']]);
});

test('Report pages provide print/PDF and Employee History selection without sensitive profile fields', async () => {
  const indexPage = await readFile(new URL('../app/erp/modules/reports/page.tsx', import.meta.url), 'utf8');
  const reportPage = await readFile(new URL('../app/erp/modules/reports/[reportCode]/page.tsx', import.meta.url), 'utf8');
  const printButton = await readFile(new URL('../app/erp/modules/reports/print-button.tsx', import.meta.url), 'utf8');
  assert.match(indexPage, /loadReportIndex/);
  assert.match(reportPage, /loadReportPage/);
  assert.match(reportPage, /name="employee"/);
  assert.match(reportPage, /ReportPrintButton/);
  assert.match(printButton, /window\.print\(\)/);
  assert.doesNotMatch(reportPage, /birthDate|password|token/i);
});
