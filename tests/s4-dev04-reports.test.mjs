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
const history = { employeeNo: '00001', employeeName: 'Ana Santos', includesSalary: true, records: [{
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

test('Report index lists exactly the reports whose own report right is granted', async () => {
  const user = actor('user', ['reports'], ['product_master_list', 'employee_job_history']);
  const result = await loadReportIndex(deps({ getActor: async () => user }));
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.reports.map(({ code }) => code), ['product-master-list', 'employee-job-history']);

  const none = await loadReportIndex(deps({ getActor: async () => actor('user', ['reports', 'human_resources'], ['view_job_history']) }));
  assert.deepEqual(none.reports, []);

  const withHistory = await loadReportIndex(deps({ getActor: async () => actor('user',
    ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']) }));
  assert.deepEqual(withHistory.reports.map(({ code }) => code), ['employee-job-history']);
});

test('Active Employees excludes separated staff; All Employees retains separated records', async () => {
  const admin = deps({ getActor: async () => actor('admin', ['reports'], ['active_employees', 'all_employees']) });
  const active = await loadReportPage('active-employees', undefined, admin);
  assert.equal(active.kind, 'ok');
  assert.equal(active.report.rows.length, 1);
  assert.equal(active.report.rows[0].employeeNo, '00001');
  assert.equal(active.report.title, 'Active Employees (Not Separated)');
  assert.deepEqual(active.report.columns.map(({ label }) => label),
    ['Employee No.', 'Last Name', 'First Name', 'Gender', 'Birth Date', 'Hire Date']);

  const all = await loadReportPage('all-employees', undefined, admin);
  assert.equal(all.kind, 'ok');
  assert.equal(all.report.title, 'All Employees (Including Separated)');
  assert.equal(all.report.rows.length, 2);
  assert.equal(all.report.rows[1].separationDate, '2025-01-01');
  assert.deepEqual(all.report.columns.map(({ label }) => label),
    ['Employee No.', 'Last Name', 'First Name', 'Gender', 'Birth Date', 'Hire Date', 'Separation Date', 'Status']);
  assert.deepEqual(all.report.rows.map((row) => row.employmentStatus), ['Active', 'Separated'],
    'Status is the employment status from sepDate, not the record status');
});

test('Employee reports show Birth Date only to Admin/Superadmin, matching the HR Employees list', async () => {
  const withBirthDate = employees.map((employee, index) => ({ ...employee, birthDate: index ? '1988-11-03' : '1990-05-12' }));
  for (const code of ['active-employees', 'all-employees']) {
    for (const role of ['admin', 'superadmin']) {
      const shown = await loadReportPage(code, undefined, deps({
        getActor: async () => actor(role, ['reports'], ['active_employees', 'all_employees']),
        listEmployees: async () => withBirthDate,
      }));
      assert.ok(shown.report.columns.some(({ key }) => key === 'birthDate'), `${role} sees Birth Date`);
      assert.equal(shown.report.rows[0].birthDate, '1990-05-12');
    }
    for (const rights of [['active_employees', 'all_employees'], ['active_employees', 'all_employees', 'view_job_history']]) {
      const hidden = await loadReportPage(code, undefined, deps({
        getActor: async () => actor('user', ['reports', 'human_resources'], rights),
        listEmployees: async () => withBirthDate,
      }));
      assert.equal(hidden.kind, 'ok');
      assert.equal(hidden.report.columns.some(({ key }) => key === 'birthDate'), false, 'column omitted, not blank');
      assert.ok(hidden.report.rows.every((row) => !('birthDate' in row)), 'Birth Date never reaches the page');
    }
    const response = await handleReportRequest(new Request(`https://hope.test/api/reports/${code}`), code, deps({
      getActor: async () => actor('user', ['reports'], ['active_employees', 'all_employees', 'view_job_history']),
      listEmployees: async () => withBirthDate,
    }));
    assert.equal(response.status, 200);
    assert.doesNotMatch(await response.text(), /birthDate|1990-05-12|Birth Date/);
  }
});

test('Employee reports show the same guide columns to managers: no record Status/Stamp', async () => {
  for (const code of ['active-employees', 'all-employees']) {
    const result = await loadReportPage(code, undefined, deps({
      getActor: async () => actor('admin', ['reports'], ['active_employees', 'all_employees']),
    }));
    assert.equal(result.kind, 'ok');
    assert.equal(result.report.columns.some(({ key }) => key === 'recordStatus' || key === 'stamp'), false);
  }
});

test('Report money columns render as $ amounts; Job History record status is capitalised', async () => {
  const { formatReportMoney, reportCellText, employmentStatus } = reportsModule;
  assert.equal(formatReportMoney('48000.00'), '$48,000.00');
  assert.equal(formatReportMoney('13.75'), '$13.75');
  assert.equal(formatReportMoney(null), null);
  assert.equal(reportCellText({ key: 'p', label: 'P', format: 'money' }, { p: null }), '—');
  assert.equal(reportCellText({ key: 'p', label: 'P' }, { p: '13.75' }), '13.75');
  assert.equal(employmentStatus(null), 'Active');
  assert.equal(employmentStatus('2025-12-31'), 'Separated');

  const products = await loadReportPage('product-master-list', undefined, deps());
  assert.equal(products.report.title, 'Product Master List (Current Price)');
  assert.equal(products.report.columns.find(({ key }) => key === 'currentPrice').format, 'money');

  const admin = await loadReportPage('employee-job-history', '00001', deps({
    getActor: async () => actor('admin', ['reports'], ['employee_job_history', 'view_job_history']),
    getEmployeeHistory: async () => ({ ...history, records: [...history.records, { ...history.records[0], effectiveDate: '2021-01-01', recordStatus: 'inactive' }] }),
  }));
  assert.equal(admin.report.columns.find(({ key }) => key === 'salary').format, 'money');
  assert.deepEqual(admin.report.rows.map((row) => row.recordStatus).sort(), ['Active', 'Inactive']);

  const page = await readFile(new URL('../app/erp/modules/reports/[reportCode]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /reportCellText\(column, row\)/);
});

test('Job History needs only its report right; salary is shown only with View Job History', async () => {
  let reads = 0;
  const noRight = await loadReportPage('employee-job-history', undefined, deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['view_job_history']),
    listHistoryEmployees: async () => { reads += 1; return []; },
  }));
  assert.equal(noRight.kind, 'forbidden');
  assert.equal(reads, 0);

  const reportOnly = actor('user', ['reports'], ['employee_job_history']);
  const selection = await loadReportPage('employee-job-history', undefined, deps({ getActor: async () => reportOnly }));
  assert.equal(selection.kind, 'select_employee');
  const hidden = await loadReportPage('employee-job-history', '00001', deps({
    getActor: async () => reportOnly,
    getEmployeeHistory: async () => ({ ...history, includesSalary: false,
      records: history.records.map(({ salary, ...rest }) => rest) }),
  }));
  assert.equal(hidden.kind, 'ok');
  assert.ok(!hidden.report.columns.some(({ key }) => key === 'salary'));
  assert.equal('salary' in hidden.report.rows[0], false);
  assert.match(hidden.report.subtitle, /Salary hidden/);

  const selected = await loadReportPage('employee-job-history', '00001', deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']),
  }));
  assert.equal(selected.kind, 'ok');
  assert.ok(selected.report.columns.some(({ key }) => key === 'salary'));
  assert.equal(selected.report.rows[0].salary, '48000.00');
  assert.ok(!selected.report.columns.some(({ key }) => key === 'birthDate'));
  assert.equal((await loadReportPage('employee-job-history', 'invalid/employee', deps({
    getActor: async () => reportOnly,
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
      employee_active: [{ empno: '00001', firstname: 'Ana', lastname: 'Santos', gender: 'F', birthdate: '1990-05-12', hiredate: '2020-01-01', sepdate: null, is_deleted: false, stamp: 'ADD system' },
        { empno: '00003', firstname: 'Jose', lastname: 'Cruz', gender: 'M', birthdate: '1988-11-03', hiredate: '2020-02-01', sepdate: '2025-01-01', is_deleted: false, stamp: 'EDIT system' }],
      employee: [{ empno: '00001', firstname: 'Ana', lastname: 'Santos', gender: 'F', hiredate: '2020-01-01', sepdate: null, is_deleted: false, stamp: 'ADD system' },
        { empno: '00003', firstname: 'Jose', lastname: 'Cruz', gender: 'M', hiredate: '2020-02-01', sepdate: '2025-01-01', is_deleted: false, stamp: 'EDIT system' },
        { empno: '00005', firstname: 'Mia', lastname: 'Deleted', gender: 'F', hiredate: '2020-03-01', sepdate: null, is_deleted: true, stamp: 'DELETE system' }],
      jobhistory_active: [{ jobcode: 'PR1', deptcode: 'IT', effdate: '2020-01-01', salary: '48000' }],
      job_active: [{ jobcode: 'PR1', jobdesc: 'Programmer' }],
      department_active: [{ deptcode: 'IT', deptname: 'Information Technology' }],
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
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`)
    .replace("from '@/lib/reports'", `from '${reportsModuleUri}'`);
  globalThis.__s4ReportServer = { ...state, historyCalls: [] };
  const { reportDependencies } = await import(uri(compile(source)));
  return { state: globalThis.__s4ReportServer, dependencies: reportDependencies() };
}

test('Report adapters use current-price RPC and active views; Birth Date is read only for Admin/Superadmin', async () => {
  const { state, dependencies } = await mockReportServer();
  const products = await dependencies.listProducts();
  assert.deepEqual(products.map((row) => row.currentPrice), ['14.50', null]);
  const active = await dependencies.listEmployees('active-employees');
  assert.equal(active.length, 1);
  const all = await dependencies.listEmployees('all-employees');
  assert.equal(all.length, 2);
  assert.ok(state.calls.filter((call) => typeof call.table === 'string' && call.table.startsWith('employee'))
    .every((call) => call.table === 'employee_active' && !call.columns.includes('birthdate') && !call.columns.includes('is_deleted')));
  assert.equal('birthDate' in active[0], false, 'a User never receives Birth Date');
  assert.ok(state.calls.some((call) => call.rpc === 'product_prices_as_of' && call.args.p_as_of === '2026-11-29'));

  state.access = actor('user', ['reports', 'human_resources'], ['active_employees', 'view_job_history']);
  const callsBeforeHistoryRight = state.calls.length;
  const historyRight = await dependencies.listEmployees('active-employees');
  assert.equal('birthDate' in historyRight[0], false);
  assert.doesNotMatch(state.calls.slice(callsBeforeHistoryRight).find((call) => call.table === 'employee_active').columns, /birthdate/);

  state.access = actor('admin', ['reports'], ['active_employees', 'all_employees']);
  const callsBeforeManagerActive = state.calls.length;
  const managerActive = await dependencies.listEmployees('active-employees');
  assert.deepEqual(managerActive.map((row) => row.employeeNo), ['00001']);
  assert.equal('recordStatus' in managerActive[0], false);
  assert.equal(managerActive[0].birthDate, '1990-05-12');
  const managerActiveCall = state.calls.slice(callsBeforeManagerActive).find((call) => call.table === 'employee_active');
  assert.ok(managerActiveCall);
  assert.match(managerActiveCall.columns, /birthdate/);

  const callsBeforeManagerAll = state.calls.length;
  const managerAll = await dependencies.listEmployees('all-employees');
  assert.deepEqual(managerAll.map((row) => row.employeeNo), ['00001', '00003'], 'soft-deleted employees stay out of reports');
  assert.equal(state.calls.slice(callsBeforeManagerAll).some((call) => call.table === 'employee'), false);

  state.access = actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']);
  const options = await dependencies.listHistoryEmployees();
  assert.equal(options[0].employeeNo, '00001');
  const callsBeforeHistory = state.calls.length;
  const data = await dependencies.getEmployeeHistory('00001');
  assert.equal(data.includesSalary, true);
  assert.equal(data.records[0].salary, '48000.00');
  assert.equal(data.records[0].jobDescription, 'Programmer');
  assert.equal(data.records[0].departmentName, 'Information Technology');
  assert.deepEqual(state.historyCalls, [['employee', '00001', 'user']]);
  const historyCall = state.calls.slice(callsBeforeHistory).find((call) => call.table === 'jobhistory_active');
  assert.match(historyCall.columns, /salary/);

  state.access = actor('user', ['reports'], ['employee_job_history']);
  const callsBeforeHidden = state.calls.length;
  const hidden = await dependencies.getEmployeeHistory('00001');
  assert.equal(hidden.includesSalary, false);
  assert.equal('salary' in hidden.records[0], false);
  const hiddenCall = state.calls.slice(callsBeforeHidden).find((call) => call.table === 'jobhistory_active');
  assert.doesNotMatch(hiddenCall.columns, /salary/);

  state.access = actor('user', ['reports'], ['view_job_history']);
  await assert.rejects(dependencies.getEmployeeHistory('00001'), /Report access is unavailable/);
});

test('Report pages provide print/PDF and Employee History selection without sensitive profile fields', async () => {
  const indexPage = await readFile(new URL('../app/erp/modules/reports/page.tsx', import.meta.url), 'utf8');
  const reportPage = await readFile(new URL('../app/erp/modules/reports/[reportCode]/page.tsx', import.meta.url), 'utf8');
  const printButton = await readFile(new URL('../app/erp/modules/reports/print-button.tsx', import.meta.url), 'utf8');
  assert.match(indexPage, /loadReportIndex/);
  assert.match(reportPage, /loadReportPage/);
  assert.match(reportPage, /name="employee"/);
  assert.match(reportPage, /<ReportPrintActions title=\{result\.report\.title\} \/>/);
  assert.match(printButton, /window\.print\(\)/);
  assert.match(printButton, />Print<\/button>/);
  assert.match(printButton, />Save as PDF<\/button>/);
  assert.match(printButton, /print:hidden/);
  assert.match(reportPage, /← Reports<\/Link>/);
  assert.match(reportPage, /print:hidden">← Reports/);
  const shell = await readFile(new URL('../app/erp/erp-shell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /<aside className="[^"]*print:hidden/);
  const css = await readFile(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /@media print/);
  assert.doesNotMatch(reportPage, /birthDate|password|token/i);
});
