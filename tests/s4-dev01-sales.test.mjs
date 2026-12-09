import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const salesSource = compile((await readFile(new URL('../lib/sales.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const {
  handleCreateSaleRequest, handleUpdateSaleRequest, loadSalesList, loadSaleEditPage,
  isValidSalesDate, salesSearchFilter, customerNameSearchFilter, employeeNameSearchFilter, isEmployedOn,
} = await import(uri(salesSource));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'user', rights = ['add_sale']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role,
  modules: [{ code: 'sales' }], rights, unavailable: false,
});
const header = { salesDate: '2026-01-20', customerNo: 'c0001', employeeNo: '00005' };
const request = (body, origin = 'https://hope.example.test') => new Request('https://hope.example.test/api/sales', {
  method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const updateRequest = (body, origin = 'https://hope.example.test') => new Request('https://hope.example.test/api/sales/TR000125', {
  method: 'PATCH', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const dependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  listSales: async () => [],
  listCustomers: async () => [],
  listEligibleEmployees: async () => [],
  getSaleForEdit: async (transactionNo) => ({ transactionNo, salesDate: '2026-01-01', customerNo: 'C0001', employeeNo: '00005' }),
  isCustomerActive: async () => true,
  isEmployeeEligible: async () => true,
  createSale: async () => 'TR000125',
  updateSale: async () => true,
  ...overrides,
});

test('Sales Date and Sales search validation reject malformed inputs safely', () => {
  assert.equal(isValidSalesDate('2024-02-29'), true);
  assert.equal(isValidSalesDate('2025-02-29'), false);
  assert.equal(isValidSalesDate('2026-13-01'), false);
  const filter = salesSearchFilter('TR_1%');
  assert.equal(filter.split(',').length, 3);
  assert.ok(filter.includes('\\\\_1'));
  assert.ok(filter.includes('\\\\%%'));
});

test('Sales list forces Users to active rows and carries the server-derived rights', async () => {
  let query;
  const result = await loadSalesList({ status: 'inactive', search: 'TR1' }, dependencies({
    getActor: async () => actor('user', ['view_sale_detail']),
    listSales: async (value) => { query = value; return []; },
  }));
  assert.equal(result.kind, 'ok');
  assert.deepEqual(query, { status: 'active', search: 'TR1' });
  assert.equal(result.access.rights.includes('view_sale_detail'), true);
});

test('Sales list rejects unassigned modules, malformed filters and repeated filters', async () => {
  assert.equal((await loadSalesList({}, dependencies({ getActor: async () => ({ ...actor(), modules: [] }) }))).kind, 'forbidden');
  assert.equal((await loadSalesList({ status: 'invalid' }, dependencies())).kind, 'invalid');
  assert.equal((await loadSalesList({ search: 'x'.repeat(101) }, dependencies())).kind, 'invalid');
  const response = await (await import(uri(salesSource))).handleSalesListRequest(
    new Request('https://hope.example.test/api/sales?q=a&q=b'), dependencies(),
  );
  assert.equal(response.status, 400);
});

test('New Sale requires add_sale, validates only header fields and returns the generated key', async () => {
  let inserted;
  const response = await handleCreateSaleRequest(request(header), dependencies({
    createSale: async (input) => { inserted = input; return 'TR000125'; },
  }));
  assert.equal(response.status, 201);
  assert.deepEqual(inserted, { salesDate: '2026-01-20', customerNo: 'C0001', employeeNo: '00005' });
  assert.deepEqual(await response.json(), { saved: true, transactionNo: 'TR000125' });

  let writes = 0;
  const denied = await handleCreateSaleRequest(request(header), dependencies({
    getActor: async () => actor('user', ['view_sale_detail']),
    createSale: async () => { writes += 1; return 'TR000126'; },
  }));
  assert.equal(denied.status, 403);
  assert.equal(writes, 0);
});

test('New Sale rejects forged identifiers, invalid dates, cross-origin and ineligible references', async () => {
  for (const body of [
    { ...header, transNo: 'TR000126' },
    { ...header, is_deleted: false },
    { ...header, salesDate: '2026-02-30' },
    { ...header, customerNo: 'TOO-LONG' },
    { ...header, employeeNo: '' },
  ]) {
    assert.equal((await handleCreateSaleRequest(request(body), dependencies())).status, 400);
  }
  assert.equal((await handleCreateSaleRequest(request(header, 'https://attacker.example'), dependencies())).status, 403);

  let writes = 0;
  const inactiveCustomer = await handleCreateSaleRequest(request(header), dependencies({
    isCustomerActive: async () => false, createSale: async () => { writes += 1; return 'TR000127'; },
  }));
  assert.equal(inactiveCustomer.status, 422);
  const separatedEmployee = await handleCreateSaleRequest(request(header), dependencies({
    isEmployeeEligible: async () => false, createSale: async () => { writes += 1; return 'TR000127'; },
  }));
  assert.equal(separatedEmployee.status, 422);
  assert.equal(writes, 0);
});

test('Edit Sale requires edit_sale and updates only the validated header through its dependency', async () => {
  let updated;
  const response = await handleUpdateSaleRequest(updateRequest(header), 'TR000125', dependencies({
    getActor: async () => actor('user', ['edit_sale']),
    updateSale: async (transactionNo, input) => { updated = { transactionNo, ...input }; return true; },
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(updated, {
    transactionNo: 'TR000125', salesDate: '2026-01-20', customerNo: 'C0001', employeeNo: '00005',
  });
  assert.deepEqual(await response.json(), { saved: true, transactionNo: 'TR000125' });

  let writes = 0;
  const denied = await handleUpdateSaleRequest(updateRequest(header), 'TR000125', dependencies({
    getActor: async () => actor('user', ['add_sale']),
    updateSale: async () => { writes += 1; return true; },
  }));
  assert.equal(denied.status, 403);
  assert.equal(writes, 0);

  const missingPrice = await handleUpdateSaleRequest(updateRequest(header), 'TR000125', dependencies({
    getActor: async () => actor('user', ['edit_sale']),
    updateSale: async () => { throw { code: '23514', message: 'sale_detail_price_not_available' }; },
  }));
  assert.equal(missingPrice.status, 409);
  assert.match((await missingPrice.json()).error, /No changes were saved/);
});

test('Edit Sale rejects malformed keys, invalid headers, inactive references and missing active Sales', async () => {
  const authorized = dependencies({ getActor: async () => actor('admin', ['edit_sale']) });
  assert.equal((await handleUpdateSaleRequest(updateRequest(header), 'bad-key', authorized)).status, 400);
  assert.equal((await handleUpdateSaleRequest(updateRequest({ ...header, salesDate: '2026-02-30' }), 'TR000125', authorized)).status, 400);
  assert.equal((await handleUpdateSaleRequest(updateRequest({ ...header, salesDate: '2026-01-01' }), 'TR000125', dependencies({
    getActor: async () => actor('admin', ['edit_sale']),
    isEmployeeEligible: async () => false,
  }))).status, 200); // Existing assignment and date are preserved; it is not a new salesperson selection.
  assert.equal((await handleUpdateSaleRequest(updateRequest({ ...header, employeeNo: '00006' }), 'TR000125', dependencies({
    getActor: async () => actor('admin', ['edit_sale']),
    isEmployeeEligible: async () => false,
  }))).status, 422);
  assert.equal((await handleUpdateSaleRequest(updateRequest(header), 'TR000125', dependencies({
    getActor: async () => actor('admin', ['edit_sale']),
    getSaleForEdit: async () => null,
    updateSale: async () => { throw new Error('must not update a missing Sale'); },
  }))).status, 404);
  assert.equal((await handleUpdateSaleRequest(updateRequest(header), 'TR000125', dependencies({
    getActor: async () => actor('admin', ['edit_sale']),
    updateSale: async () => false,
  }))).status, 404);
});

test('Edit Sale page requires edit_sale and loads one active header with eligible options', async () => {
  let requested;
  const result = await loadSaleEditPage('TR000125', dependencies({
    getActor: async () => actor('user', ['edit_sale']),
    getSaleForEdit: async (transactionNo) => {
      requested = transactionNo;
      return { transactionNo, salesDate: '2026-01-01', customerNo: 'C0001', employeeNo: '00005' };
    },
    listCustomers: async (right) => { assert.equal(right, 'edit_sale'); return [{ customerNo: 'C0001', name: 'Acme' }]; },
    listEligibleEmployees: async (right) => { assert.equal(right, 'edit_sale'); return [{ employeeNo: '00005', firstName: 'Jose', lastName: 'Reyes' }]; },
  }));
  assert.equal(result.kind, 'ok');
  assert.equal(requested, 'TR000125');
  assert.equal((await loadSaleEditPage('TR000125', dependencies({
    getActor: async () => actor('user', ['add_sale']),
  }))).kind, 'forbidden');
  assert.equal((await loadSaleEditPage('invalid', dependencies())).kind, 'forbidden');
});

async function mockSalesServer({ role = 'user', rights = ['view_sale_detail'], rows = {} } = {}) {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { access: { ...actor(role, rights), unavailable: false }, calls: [], rows, singles: {} };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4SalesServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    rpc(name, args) {
      globalThis.__s4SalesServer.calls.push({ rpc: name, args });
      return Promise.resolve({ data: globalThis.__s4SalesServer.rpcResult ?? true, error: null });
    },
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns, options) { call.columns = columns; if (options) call.selectOptions = options; return this; },
        limit(value) { call.limit = value; return this; },
        insert(values) { call.insert = values; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        is(column, value) { call.filters.push([column, 'is', value]); return this; },
        in(column, values) { call.filters.push([column, 'in', values]); return this; },
        or(value) { call.filter = value; return this; },
        order(column, options) { call.order = [...(call.order ?? []), [column, options]]; return this; },
        async maybeSingle() { globalThis.__s4SalesServer.calls.push(call); return { data: globalThis.__s4SalesServer.singles[table] ?? null, error: null }; },
        async single() { globalThis.__s4SalesServer.calls.push(call); return { data: globalThis.__s4SalesServer.singles[table] ?? null, error: null }; },
        then(resolve, reject) {
          globalThis.__s4SalesServer.calls.push(call);
          if (call.selectOptions?.head) return Promise.resolve({ data: null, count: globalThis.__s4SalesServer.counts?.[String(call.filters.find(([column]) => column === 'is_deleted')?.[1])] ?? 0, error: null }).then(resolve, reject);
          return Promise.resolve({ data: globalThis.__s4SalesServer.rows[table] ?? [], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/sales-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replaceAll("from '@/lib/sales'", `from '${uri(salesSource)}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__s4SalesServer = state;
  const { salesDependencies } = await import(uri(compile(serverSource)));
  return { state, deps: salesDependencies() };
}

test('Sales data adapter ignores caller role and suppresses User status columns', async () => {
  const user = await mockSalesServer({ role: 'user', rights: ['view_sale_detail'], rows: {
    sales_active: [{ transno: 'TR000001', salesdate: '2026-01-01', custno: 'C0001', empno: '00005' }],
    customer_active: [{ custno: 'C0001', custname: 'Acme' }],
    employee_active: [{ empno: '00005', firstname: 'Jose', lastname: 'Reyes' }],
    sales_totals: [{ transno: 'TR000001', total_amount: '15.63', unpriced_line_count: 0 }],
  } });
  const rows = await user.deps.listSales({ status: 'all', search: '' });
  assert.equal(rows[0].totalAmount, '15.63');
  assert.equal(rows[0].employeeName, 'Jose Reyes');
  assert.equal(rows[0].recordStatus, undefined);
  assert.equal(user.state.calls[0].table, 'sales_active');
  assert.doesNotMatch(user.state.calls[0].columns, /is_deleted|stamp/);
});

test('Edit Sale adapter reads only an active header and invokes the atomic database update', async () => {
  const server = await mockSalesServer({ role: 'admin', rights: ['edit_sale'] });
  server.state.singles.sales = {
    transno: 'TR000125', salesdate: '2026-01-01', custno: 'C0001', empno: '00005',
  };
  const sale = await server.deps.getSaleForEdit('TR000125');
  assert.deepEqual(sale, {
    transactionNo: 'TR000125', salesDate: '2026-01-01', customerNo: 'C0001', employeeNo: '00005',
  });
  assert.deepEqual(server.state.calls[0].filters, [['transno', 'TR000125'], ['is_deleted', false]]);
  const updated = await server.deps.updateSale('TR000125', {
    salesDate: '2026-01-20', customerNo: 'C0002', employeeNo: '00007',
  });
  assert.equal(updated, true);
  assert.deepEqual(server.state.calls.at(-1), {
    rpc: 'update_sale_and_reprice',
    args: { p_transno: 'TR000125', p_salesdate: '2026-01-20', p_custno: 'C0002', p_empno: '00007' },
  });

  const legacy = await mockSalesServer({ role: 'admin', rights: ['edit_sale'] });
  legacy.state.singles.sales = {
    transno: 'TR000126', salesdate: '2026-01-01', custno: null, empno: null,
  };
  assert.deepEqual(await legacy.deps.getSaleForEdit('TR000126'), {
    transactionNo: 'TR000126', salesDate: '2026-01-01', customerNo: null, employeeNo: null,
  });
});

test('Sales add/edit forms and routes enforce their separate rights', async () => {
  const form = await readFile(new URL('../app/erp/modules/sales/sale-header-form.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../app/api/sales/route.ts', import.meta.url), 'utf8');
  const editRoute = await readFile(new URL('../app/api/sales/[transactionNo]/route.ts', import.meta.url), 'utf8');
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const editPage = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/edit/page.tsx', import.meta.url), 'utf8');
  assert.match(form, /name="salesDate"/);
  assert.match(form, /name="customerNo"/);
  assert.match(form, /name="employeeNo"/);
  assert.doesNotMatch(form, /name="transNo"/);
  assert.match(form, /result\.transactionNo/);
  assert.match(route, /handleCreateSaleRequest/);
  assert.match(editRoute, /PATCH/);
  assert.match(editRoute, /handleUpdateSaleRequest/);
  assert.match(page, /canAddSale &&/);
  assert.match(page, /canEditSale &&/);
  assert.match(editPage, /loadSaleEditPage/);
  assert.match(form, /Price History/);
  assert.match(page, /sale\.totalAmount === null/);
});

test('Sale header edit never price-checks, reprices or updates inactive Sale Detail lines', async () => {
  const sql = await readFile(new URL('../supabase/migrations/20261208090000_s4_dev_01_header_edit_skips_deleted_lines.sql', import.meta.url), 'utf8');
  const fn = sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.update_sale_and_reprice'));
  const check = fn.slice(fn.indexOf('IF v_date_changed AND EXISTS'), fn.indexOf('sale_detail_price_not_available'));
  assert.match(check, /WHERE d\.transno = p_transno\s+AND NOT d\.is_deleted\s+AND latest\.unitprice IS NULL/);
  assert.match(fn, /SET unitprice = \([\s\S]*?\)\s+WHERE d\.transno = p_transno\s+AND NOT d\.is_deleted;/);
  // Touching an inactive line would replace its DELETE stamp with EDIT.
  assert.doesNotMatch(fn, /SET unitprice = NULL/);
  assert.doesNotMatch(fn, /AND d\.is_deleted\b/);
  // A restore re-snapshots the line at the Sale's current date instead.
  const trigger = sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.trg_snapshot_salesdetail_unitprice'), sql.indexOf('CREATE OR REPLACE FUNCTION public.update_sale_and_reprice'));
  assert.match(trigger, /AND NOT \(OLD\.is_deleted AND NOT NEW\.is_deleted\) THEN\s+RETURN NEW;/);
});

test('Sales search filters escape user text and add server-resolved name matches as quoted code lists', () => {
  const filter = salesSearchFilter('Acme', { customerNos: ['C0001', 'C"2'], employeeNos: ['00005'] });
  assert.match(filter, /^transno\.ilike\."%Acme%",custno\.ilike\."%Acme%",empno\.ilike\."%Acme%"/);
  assert.ok(filter.includes('custno.in.("C0001","C\\"2")'));
  assert.ok(filter.includes('empno.in.("00005")'));
  assert.equal(salesSearchFilter('Acme', { customerNos: [], employeeNos: [] }).split(',').length, 3);

  assert.equal(customerNameSearchFilter('a,b)'), 'custname.ilike."%a,b)%"');
  const employee = employeeNameSearchFilter('Jose  Reyes');
  assert.ok(employee.startsWith('firstname.ilike."%Jose  Reyes%",lastname.ilike."%Jose  Reyes%"'));
  assert.ok(employee.endsWith('and(firstname.ilike."%Jose%",lastname.ilike."%Reyes%")'));
  assert.equal(employeeNameSearchFilter('Reyes').split(',').length, 2);
});

test('Sales list resolves customer and salesperson names server-side from role-appropriate tables', async () => {
  const user = await mockSalesServer({ role: 'user', rows: {
    customer_active: [{ custno: 'C0001' }],
    employee_active: [{ empno: '00005' }],
    sales_active: [],
  } });
  await user.deps.listSales({ status: 'active', search: 'acme' });
  const [customerLookup, employeeLookup] = user.state.calls;
  assert.equal(customerLookup.table, 'customer_active');
  assert.equal(customerLookup.filter, 'custname.ilike."%acme%"');
  assert.equal(customerLookup.limit, 500);
  assert.equal(employeeLookup.table, 'employee_active');
  const salesQuery = user.state.calls.find(({ table }) => table === 'sales_active');
  assert.ok(salesQuery.filter.includes('custno.in.("C0001")'));
  assert.ok(salesQuery.filter.includes('empno.in.("00005")'));

  const admin = await mockSalesServer({ role: 'admin', rows: { customer: [], employee: [], sales: [] } });
  await admin.deps.listSales({ status: 'all', search: 'x' });
  assert.deepEqual(admin.state.calls.slice(0, 2).map(({ table }) => table), ['customer', 'employee']);
});

test('Sales status counts are manager-only exact head counts that reuse the search clause', async () => {
  const admin = await mockSalesServer({ role: 'admin', rows: { customer: [{ custno: 'C0001' }], employee: [] } });
  admin.state.counts = { false: 120, true: 5 };
  assert.deepEqual(await admin.deps.countSales({ search: 'acme' }), { active: 120, inactive: 5 });
  const countCalls = admin.state.calls.filter(({ selectOptions }) => selectOptions?.head);
  assert.equal(countCalls.length, 2);
  for (const call of countCalls) {
    assert.equal(call.table, 'sales');
    assert.deepEqual(call.selectOptions, { count: 'exact', head: true });
    assert.ok(call.filter.includes('custno.in.("C0001")'));
  }

  const user = await mockSalesServer({ role: 'user' });
  await assert.rejects(user.deps.countSales({ search: '' }), /manager-only/);

  let counted = 0;
  const managers = await loadSalesList({ search: '' }, dependencies({
    getActor: async () => actor('superadmin'),
    countSales: async () => { counted += 1; return { active: 2, inactive: 1 }; },
  }));
  assert.deepEqual(managers.counts, { active: 2, inactive: 1, all: 3 });
  const users = await loadSalesList({ search: '' }, dependencies({ countSales: async () => { counted += 1; return { active: 0, inactive: 0 }; } }));
  assert.equal(users.counts, undefined);
  assert.equal(counted, 1);
});

test('Sales page shows Active/Inactive/All tabs for managers and only [transactionNo] dynamic segments exist', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /<select id="sales-status"/);
  assert.match(page, /isManager && result\.counts && \(\s*<RecordStatusTabs/);
  const { readdir } = await import('node:fs/promises');
  for (const dir of ['../app/api/sales/', '../app/erp/modules/sales/']) {
    const entries = await readdir(new URL(dir, import.meta.url));
    assert.equal(entries.includes('[transno]'), false, `${dir} must not contain [transno]`);
    assert.equal(entries.includes('[transactionNo]'), true);
  }
});

test('Salesperson must be employed on the Sales Date (hired on or before it, not separated before it)', () => {
  const employee = { hireDate: '2020-03-01', separationDate: '2025-12-31' };
  assert.equal(isEmployedOn(employee, '2020-03-01'), true);
  assert.equal(isEmployedOn(employee, '2025-12-31'), true);
  assert.equal(isEmployedOn(employee, '2020-02-29'), false);
  assert.equal(isEmployedOn(employee, '2026-01-01'), false);
  assert.equal(isEmployedOn({ hireDate: '2020-03-01', separationDate: null }, '2031-01-01'), true);
  assert.equal(isEmployedOn({ hireDate: null, separationDate: null }, '2026-01-01'), false);
  assert.equal(isEmployedOn(employee, 'not-a-date'), false);
});

test('New and Edit Sale check the salesperson against the submitted Sales Date', async () => {
  const seen = [];
  const deps = (eligible) => dependencies({
    getActor: async () => actor('admin', ['add_sale', 'edit_sale']),
    isEmployeeEligible: async (...args) => { seen.push(args); return eligible; },
  });
  const created = await handleCreateSaleRequest(request(header), deps(false));
  assert.equal(created.status, 422);
  assert.match((await created.json()).error, /not employed on the Sales Date/);
  assert.deepEqual(seen.at(-1), ['00005', '2026-01-20']);
  assert.equal((await handleCreateSaleRequest(request(header), deps(true))).status, 201);

  // Same salesperson, new date: the rule is re-checked for the new date.
  const moved = await handleUpdateSaleRequest(updateRequest(header), 'TR000125', deps(false));
  assert.equal(moved.status, 422);
  assert.match((await moved.json()).error, /not employed on the Sales Date/);
  assert.deepEqual(seen.at(-1), ['00005', '2026-01-20', 'edit_sale']);
});

test('Salesperson adapter lists non-deleted employees with dates and checks employment on the date', async () => {
  const server = await mockSalesServer({ role: 'admin', rights: ['add_sale'], rows: {
    employee_active: [{ empno: '00005', firstname: 'Jose', lastname: 'Reyes', hiredate: '2020-01-01', sepdate: '2023-12-31' }],
  } });
  const options = await server.deps.listEligibleEmployees();
  assert.deepEqual(options, [{ employeeNo: '00005', firstName: 'Jose', lastName: 'Reyes', hireDate: '2020-01-01', separationDate: '2023-12-31' }]);
  const listCall = server.state.calls.find(({ table }) => table === 'employee_active');
  assert.equal(listCall.columns, 'empno,firstname,lastname,hiredate,sepdate');
  assert.equal(listCall.filters.some(([column]) => column === 'sepdate'), false);

  server.state.singles.employee_active = { empno: '00005', hiredate: '2020-01-01', sepdate: '2023-12-31' };
  assert.equal(await server.deps.isEmployeeEligible('00005', '2023-06-01'), true);
  assert.equal(await server.deps.isEmployeeEligible('00005', '2024-01-01'), false);
  assert.equal(await server.deps.isEmployeeEligible('00005', '2019-12-31'), false);
  server.state.singles.employee_active = null; // deleted or unknown
  assert.equal(await server.deps.isEmployeeEligible('00005', '2023-06-01'), false);
});

test('Sale header form offers only Employees employed on the selected Sales Date', async () => {
  const form = await readFile(new URL('../app/erp/modules/sales/sale-header-form.tsx', import.meta.url), 'utf8');
  assert.match(form, /employees\.filter\(\(employee\) => isEmployedOn\(employee, salesDate\)\)/);
  assert.match(form, /onChange=\{\(event\) => setSalesDate\(event\.target\.value\)\}/);
  assert.match(form, /\{employedOnDate\.map\(\(employee\) =>/);
});
