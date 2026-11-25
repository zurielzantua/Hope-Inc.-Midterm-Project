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
const { handleCreateSaleRequest, loadSalesList, isValidSalesDate, salesSearchFilter } = await import(uri(salesSource));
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
const dependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  listSales: async () => [],
  listCustomers: async () => [],
  listEligibleEmployees: async () => [],
  isCustomerActive: async () => true,
  isEmployeeEligible: async () => true,
  createSale: async () => 'TR000125',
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
  assert.equal(inactiveCustomer.status, 404);
  const separatedEmployee = await handleCreateSaleRequest(request(header), dependencies({
    isEmployeeEligible: async () => false, createSale: async () => { writes += 1; return 'TR000127'; },
  }));
  assert.equal(separatedEmployee.status, 404);
  assert.equal(writes, 0);
});

async function mockSalesServer({ role = 'user', rights = ['view_sale_detail'], rows = {} } = {}) {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { access: { ...actor(role, rights), unavailable: false }, calls: [], rows, singles: {} };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4SalesServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns) { call.columns = columns; return this; },
        insert(values) { call.insert = values; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        is(column, value) { call.filters.push([column, 'is', value]); return this; },
        in(column, values) { call.filters.push([column, 'in', values]); return this; },
        or(value) { call.filter = value; return this; },
        order(column, options) { call.order = [...(call.order ?? []), [column, options]]; return this; },
        async maybeSingle() { globalThis.__s4SalesServer.calls.push(call); return { data: globalThis.__s4SalesServer.singles[table] ?? null, error: null }; },
        async single() { globalThis.__s4SalesServer.calls.push(call); return { data: globalThis.__s4SalesServer.singles[table] ?? null, error: null }; },
        then(resolve, reject) { globalThis.__s4SalesServer.calls.push(call); return Promise.resolve({ data: globalThis.__s4SalesServer.rows[table] ?? [], error: null }).then(resolve, reject); },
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

test('Sales add form and routes expose generated transaction number without accepting it from clients', async () => {
  const form = await readFile(new URL('../app/erp/modules/sales/sale-header-form.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../app/api/sales/route.ts', import.meta.url), 'utf8');
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  assert.match(form, /name="salesDate"/);
  assert.match(form, /name="customerNo"/);
  assert.match(form, /name="employeeNo"/);
  assert.doesNotMatch(form, /name="transNo"/);
  assert.match(form, /result\.transactionNo/);
  assert.match(route, /handleCreateSaleRequest/);
  assert.match(page, /canAddSale &&/);
  assert.match(page, /sale\.totalAmount === null/);
});
