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
}, {
  effectiveDate: '2023-01-01', jobCode: 'PR1', jobDescription: 'Programmer', departmentCode: 'IT', departmentName: 'IT', salary: '52000.00', recordStatus: 'active', stamp: 'EDIT system',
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
  const active = await loadReportPage('active-employees', {}, admin);
  assert.equal(active.kind, 'ok');
  assert.equal(active.report.rows.length, 1);
  assert.equal(active.report.rows[0].employeeNo, '00001');
  assert.equal(active.report.title, 'Active Employees (Not Separated)');
  assert.deepEqual(active.report.columns.map(({ label }) => label),
    ['Employee No.', 'Last Name', 'First Name', 'Gender', 'Birth Date', 'Hire Date']);

  const all = await loadReportPage('all-employees', {}, admin);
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
      const shown = await loadReportPage(code, {}, deps({
        getActor: async () => actor(role, ['reports'], ['active_employees', 'all_employees']),
        listEmployees: async () => withBirthDate,
      }));
      assert.ok(shown.report.columns.some(({ key }) => key === 'birthDate'), `${role} sees Birth Date`);
      assert.equal(shown.report.rows[0].birthDate, '1990-05-12');
    }
    for (const rights of [['active_employees', 'all_employees'], ['active_employees', 'all_employees', 'view_job_history']]) {
      const hidden = await loadReportPage(code, {}, deps({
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
    const result = await loadReportPage(code, {}, deps({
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

  const products = await loadReportPage('product-master-list', {}, deps());
  assert.equal(products.report.title, 'Product Master List (Current Price)');
  assert.equal(products.report.columns.find(({ key }) => key === 'currentPrice').format, 'money');

  const admin = await loadReportPage('employee-job-history', { employee: '00001' }, deps({
    getActor: async () => actor('admin', ['reports'], ['employee_job_history', 'view_job_history']),
    getEmployeeHistory: async () => ({ ...history, records: [...history.records, { ...history.records[0], effectiveDate: '2021-01-01', recordStatus: 'inactive' }] }),
  }));
  assert.equal(admin.report.columns.find(({ key }) => key === 'salary').format, 'money');
  assert.deepEqual([...new Set(admin.report.rows.map((row) => row.recordStatus))].sort(), ['Active', 'Inactive']);

  const page = await readFile(new URL('../app/erp/modules/reports/[reportCode]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /reportCellText\(column, row\)/);
});

test('Job History needs only its report right; salary is shown only with View Job History', async () => {
  let reads = 0;
  const noRight = await loadReportPage('employee-job-history', {}, deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['view_job_history']),
    listHistoryEmployees: async () => { reads += 1; return []; },
  }));
  assert.equal(noRight.kind, 'forbidden');
  assert.equal(reads, 0);

  const reportOnly = actor('user', ['reports'], ['employee_job_history']);
  const selection = await loadReportPage('employee-job-history', {}, deps({ getActor: async () => reportOnly }));
  assert.equal(selection.kind, 'select_employee');
  const hidden = await loadReportPage('employee-job-history', { employee: '00001' }, deps({
    getActor: async () => reportOnly,
    getEmployeeHistory: async () => ({ ...history, includesSalary: false,
      records: history.records.map(({ salary, ...rest }) => rest) }),
  }));
  assert.equal(hidden.kind, 'ok');
  assert.ok(!hidden.report.columns.some(({ key }) => key === 'salary'));
  assert.equal('salary' in hidden.report.rows[0], false);
  assert.match(hidden.report.subtitle, /Salary hidden/);

  const selected = await loadReportPage('employee-job-history', { employee: '00001' }, deps({
    getActor: async () => actor('user', ['reports', 'human_resources'], ['employee_job_history', 'view_job_history']),
  }));
  assert.equal(selected.kind, 'ok');
  assert.ok(selected.report.columns.some(({ key }) => key === 'salary'));
  assert.deepEqual(selected.report.rows.map((row) => row.effectiveDate), ['2023-01-01', '2020-01-01']);
  assert.equal(selected.report.rows[0].salary, '52000.00');
  assert.ok(!selected.report.columns.some(({ key }) => key === 'birthDate'));
  assert.equal((await loadReportPage('employee-job-history', { employee: 'invalid/employee' }, deps({
    getActor: async () => reportOnly,
  }))).kind, 'invalid');
});

test('Top reports validate dates and Top N before calling the data query', async () => {
  let calls = 0;
  const authorized = deps({
    getActor: async () => actor('user', ['reports'], ['top_customers', 'top_products', 'top_sales']),
    listTopCustomers: async (filters) => {
      calls += 1;
      assert.deepEqual(filters, { from: '2026-01-01', to: '2026-01-31', topN: 5 });
      return [{ customerNo: 'C0001', customerName: 'Acme', salesTotal: '120.00' }];
    },
    listTopProducts: async () => [
      { productCode: 'PR0001', description: 'Printer', totalQuantity: '5.00', salesTotal: '72.50' },
      { productCode: 'PR0002', description: 'Paper', totalQuantity: '3.00', salesTotal: '30.00' },
    ],
    listTopSales: async () => [{
      transactionNo: 'TR000001', salesDate: '2026-01-20', customerNo: 'C0001',
      customerName: 'Acme', employeeName: 'Juan Reyes', salesTotal: '72.50',
    }],
  });
  const result = await loadReportPage('top-customers', { from: '2026-01-01', to: '2026-01-31', topN: '5' }, authorized);
  assert.equal(result.kind, 'ok');
  assert.match(result.report.subtitle, /unavailable totals are excluded/);
  assert.equal(result.report.columns[0].label, 'Rank');
  assert.equal(result.report.rows[0].rank, '1');
  const products = await loadReportPage('top-products', { from: '2026-01-01', to: '2026-01-31', topN: '5' }, authorized);
  assert.equal(products.kind, 'ok');
  assert.deepEqual(products.report.rows.map((row) => row.rank), ['1', '2']);
  const sales = await loadReportPage('top-sales', { from: '2026-01-01', to: '2026-01-31', topN: '5' }, authorized);
  assert.equal(sales.kind, 'ok');
  assert.equal(sales.report.columns.find(({ key }) => key === 'employeeName').label, 'Employee');
  assert.equal(sales.report.rows[0].employeeName, 'Juan Reyes');
  for (const filters of [
    { from: '2026-02-30', to: '2026-03-01', topN: '5' },
    { from: '2026-03-02', to: '2026-03-01', topN: '5' },
    { from: '2026-01-01', to: '2026-01-31', topN: '101' },
    { from: '2026-01-01', to: '2026-01-31', topN: '1e2' },
  ]) assert.equal((await loadReportPage('top-sales', filters, authorized)).kind, 'invalid');
  assert.equal(calls, 1);
});

test('Top reports open on all dates with Top 10 and still accept a range, using the guide columns', async () => {
  const seen = [];
  const authorized = deps({
    getActor: async () => actor('user', ['reports'], ['top_customers', 'top_products', 'top_sales']),
    listTopCustomers: async (filters) => { seen.push(filters); return [{ customerNo: 'C0001', customerName: 'Acme', salesTotal: '510.00' }]; },
    listTopProducts: async (filters) => { seen.push(filters); return [{ productCode: 'PR0001', description: 'Printer', totalQuantity: '444.00', salesTotal: '412.50' },
      { productCode: 'PR0002', description: 'Paper', totalQuantity: '1.25', salesTotal: '10.00' }]; },
    listTopSales: async (filters) => { seen.push(filters); return [{ transactionNo: 'TR000001', salesDate: '2026-01-20', customerNo: 'C0001',
      customerName: 'Acme', employeeName: 'Juan Reyes', salesTotal: '234.50' }]; },
  });
  const opened = await loadReportPage('top-customers', {}, authorized);
  assert.equal(opened.kind, 'ok');
  assert.deepEqual(seen.at(-1), { from: '0001-01-01', to: '9999-12-31', topN: 10 });
  assert.deepEqual(opened.report.filters, { from: '', to: '', topN: '10' });
  assert.match(opened.report.subtitle, /^All dates · Top 10/);
  assert.equal(opened.report.title, 'Top Customers by Sales');
  assert.deepEqual(opened.report.columns.map(({ label }) => label), ['Rank', 'Customer No.', 'Customer Name', 'Total Sales']);
  assert.equal(opened.report.columns.at(-1).format, 'money');

  const fromOnly = await loadReportPage('top-customers', { from: '2026-01-01', topN: '3' }, authorized);
  assert.equal(fromOnly.kind, 'ok');
  assert.deepEqual(seen.at(-1), { from: '2026-01-01', to: '9999-12-31', topN: 3 });
  assert.match(fromOnly.report.subtitle, /^From 2026-01-01 · Top 3/);

  const products = await loadReportPage('top-products', {}, authorized);
  assert.equal(products.report.title, 'Top Products by Sales Amount');
  assert.deepEqual(products.report.columns.map(({ label }) => label), ['Rank', 'Product Code', 'Description', 'Quantity Sold', 'Sales Amount']);
  assert.deepEqual(products.report.rows.map((row) => row.totalQuantity), ['444', '1.25']);

  const sales = await loadReportPage('top-sales', {}, authorized);
  assert.deepEqual(sales.report.columns.map(({ label }) => label), ['Rank', 'Transaction No.', 'Sales Date', 'Customer', 'Employee', 'Total']);
  assert.equal(sales.report.columns.at(-1).format, 'money');

  const api = await handleReportRequest(new Request('https://hope.test/api/reports/top-sales'), 'top-sales', authorized);
  assert.equal(api.status, 200);
});

test('Report index follows the guide section 3.7 order', async () => {
  const all = ['top_customers', 'product_master_list', 'top_products', 'active_employees', 'all_employees', 'employee_job_history', 'top_sales'];
  const result = await loadReportIndex(deps({ getActor: async () => actor('admin', ['reports'], all) }));
  assert.deepEqual(result.reports.map(({ title }) => title), ['Top Customers', 'Product Master List', 'Top Products',
    'Active Employees', 'All Employees', 'Employee Job History', 'Top Sales']);
  const page = await readFile(new URL('../app/erp/modules/reports/[reportCode]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /const \{ report \} = result;/);
  assert.match(page, /report\.filters && \(/);
  const directory = await readFile(new URL('../app/erp/modules/reports/page.tsx', import.meta.url), 'utf8');
  assert.match(directory, /result\.reports\.map\(\(report\)/);
  assert.doesNotMatch(page, /select_filters/);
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
  assert.equal((await handleReportRequest(new Request('https://hope.test/api/reports/top-sales?topN=0'), 'top-sales', deps({
    getActor: async () => actor('user', ['reports'], ['top_sales']),
  }))).status, 400);
});

async function mockReportServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    access: actor('user', ['reports'], ['product_master_list', 'active_employees', 'all_employees', 'top_customers', 'top_products', 'top_sales']),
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
      if (name === 'product_prices_as_of') return { data: [{ prodcode: 'PR0001', unitprice: '14.50' }], error: null };
      if (name === 'report_top_customers') return { data: [{ custno: 'C0001', custname: 'Acme', sales_total: '120.00' }], error: null };
      if (name === 'report_top_products') return { data: [{ prodcode: 'PR0001', description: 'Printer', total_quantity: '5.00', sales_total: '72.50' }], error: null };
      if (name === 'report_top_sales') return { data: [{ transno: 'TR000001', salesdate: '2026-01-20', custno: 'C0001', custname: 'Acme', employee_name: 'Juan Reyes', sales_total: '72.50' }], error: null };
      return { data: [], error: null };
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
  state.access = actor('user', ['reports'], ['top_customers', 'top_products', 'top_sales']);
  const filters = { from: '2026-01-01', to: '2026-01-31', topN: 5 };
  assert.equal((await dependencies.listTopCustomers(filters))[0].salesTotal, '120.00');
  assert.equal((await dependencies.listTopProducts(filters))[0].totalQuantity, '5.00');
  assert.equal((await dependencies.listTopSales(filters))[0].transactionNo, 'TR000001');
  assert.equal((await dependencies.listTopSales(filters))[0].employeeName, 'Juan Reyes');
  for (const rpc of ['report_top_customers', 'report_top_products', 'report_top_sales']) {
    assert.ok(state.calls.some((call) => call.rpc === rpc && call.args.p_from === filters.from &&
      call.args.p_to === filters.to && call.args.p_top_n === filters.topN));
  }
});

test('Report pages provide print/PDF and Employee History selection without sensitive profile fields', async () => {
  const indexPage = await readFile(new URL('../app/erp/modules/reports/page.tsx', import.meta.url), 'utf8');
  const reportPage = await readFile(new URL('../app/erp/modules/reports/[reportCode]/page.tsx', import.meta.url), 'utf8');
  const printButton = await readFile(new URL('../app/erp/modules/reports/print-button.tsx', import.meta.url), 'utf8');
  assert.match(indexPage, /loadReportIndex/);
  assert.match(reportPage, /loadReportPage/);
  assert.match(reportPage, /name="employee"/);
  assert.match(reportPage, /name="from"/);
  assert.match(reportPage, /name="to"/);
  assert.match(reportPage, /name="topN"/);
  assert.match(reportPage, /<ReportPrintActions title=\{result\.report\.title\} \/>/);
  assert.match(printButton, /window\.print\(\)/);
  assert.match(printButton, />Print<\/button>/);
  assert.match(printButton, />Save as PDF<\/button>/);
  assert.match(printButton, /print:hidden/);
  assert.match(reportPage, /breadcrumbs=\{\[\{ label: 'Reports', href: INDEX_PATH \}/);
  const breadcrumbs = await readFile(new URL('../app/ui/breadcrumbs.tsx', import.meta.url), 'utf8');
  assert.match(breadcrumbs, /print:hidden/);
  const shell = await readFile(new URL('../app/erp/erp-shell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /<aside className="[^"]*print:hidden/);
  const css = await readFile(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /@media print/);
  assert.doesNotMatch(reportPage, /birthDate|password|token/i);
});
