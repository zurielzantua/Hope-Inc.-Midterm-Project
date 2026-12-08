import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

// S4-DEV-03: "Payment date cannot be before the Sales Date" also holds when a Sale header is edited.
const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const salesSource = compile((await readFile(new URL('../lib/sales.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const { handleUpdateSaleRequest, loadSaleEditPage, salesDateAfterPaymentMessage } = await import(uri(salesSource));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'admin', rights = ['edit_sale']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role, modules: [{ code: 'sales' }], rights, unavailable: false,
});
const header = (salesDate) => ({ salesDate, customerNo: 'C0001', employeeNo: '00005' });
const updateRequest = (body) => new Request('https://hope.example.test/api/sales/TR000125', {
  method: 'PATCH', headers: { origin: 'https://hope.example.test', 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const payment = { receiptNo: 'OR000007', paymentDate: '2026-01-10' };
const dependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  listSales: async () => [],
  listCustomers: async () => [],
  listEligibleEmployees: async () => [],
  getSaleForEdit: async (transactionNo) => ({ transactionNo, salesDate: '2026-01-05', customerNo: 'C0001', employeeNo: '00005' }),
  isCustomerActive: async () => true,
  isEmployeeEligible: async () => true,
  createSale: async () => 'TR000125',
  updateSale: async () => true,
  getEarliestActivePayment: async () => payment,
  ...overrides,
});

test('Edit Sale refuses a Sales Date later than the earliest active Payment', async () => {
  let writes = 0;
  const deps = dependencies({ updateSale: async () => { writes += 1; return true; } });
  const late = await handleUpdateSaleRequest(updateRequest(header('2026-01-11')), 'TR000125', deps);
  assert.equal(late.status, 409);
  assert.deepEqual(await late.json(), { error: 'The Sales Date cannot be later than an existing Payment (OR000007, 2026-01-10).' });
  assert.equal(writes, 0);

  // Same day as the payment, earlier dates, and unchanged dates are accepted.
  for (const date of ['2026-01-10', '2026-01-01', '2026-01-05']) {
    assert.equal((await handleUpdateSaleRequest(updateRequest(header(date)), 'TR000125', deps)).status, 200, date);
  }
  assert.equal(writes, 3);

  // No active payment: any date is allowed.
  assert.equal((await handleUpdateSaleRequest(updateRequest(header('2026-03-01')), 'TR000125', dependencies({
    getEarliestActivePayment: async () => null,
  }))).status, 200);
});

test('An unchanged Sales Date does not look up payments; Users see the date without the OR number', async () => {
  let lookups = 0;
  await handleUpdateSaleRequest(updateRequest(header('2026-01-05')), 'TR000125', dependencies({
    getEarliestActivePayment: async () => { lookups += 1; return payment; },
  }));
  assert.equal(lookups, 0);
  const user = await handleUpdateSaleRequest(updateRequest(header('2026-02-01')), 'TR000125', dependencies({
    getActor: async () => actor('user', ['edit_sale']),
  }));
  assert.equal(user.status, 409);
  assert.deepEqual(await user.json(), { error: 'The Sales Date cannot be later than an existing Payment (2026-01-10).' });
  assert.equal(salesDateAfterPaymentMessage(payment, true), 'The Sales Date cannot be later than an existing Payment (OR000007, 2026-01-10).');
});

test('Edit Sale page passes the payment limit to the form, which hints and checks it', async () => {
  const result = await loadSaleEditPage('TR000125', dependencies());
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.salesDateLimit, {
    maxDate: '2026-01-10', message: 'The Sales Date cannot be later than an existing Payment (OR000007, 2026-01-10).',
  });
  assert.equal((await loadSaleEditPage('TR000125', dependencies({ getEarliestActivePayment: async () => null }))).salesDateLimit, null);

  const page = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/edit/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /salesDateLimit=\{result\.salesDateLimit\}/);
  const form = await readFile(new URL('../app/erp/modules/sales/sale-header-form.tsx', import.meta.url), 'utf8');
  assert.match(form, /submittedDate > salesDateLimit\.maxDate\) \{\s*setError\(salesDateLimit\.message\);/);
  assert.ok(form.indexOf('setError(salesDateLimit.message)') < form.indexOf('await fetch('));
  assert.match(form, /max=\{salesDateLimit && \(!sale \|\| sale\.salesDate <= salesDateLimit\.maxDate\) \? salesDateLimit\.maxDate : undefined\}/);
  assert.match(form, /the earliest active Payment date/);
});

test('Server adapter reads the earliest active payment of the Sale', async () => {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { calls: [], single: { orno: 'OR000007', paydate: '2026-01-10' } };
  globalThis.__s4PaymentLimit = state;
  const accessModule = uri(`export const loadCurrentErpModules = async () => (${JSON.stringify({ ...actor(), unavailable: false })});`);
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({ from(table) {
    const call = { table, filters: [], order: [] };
    globalThis.__s4PaymentLimit.calls.push(call);
    return {
      select(columns) { call.columns = columns; return this; },
      eq(column, value) { call.filters.push([column, value]); return this; },
      order(column, options) { call.order.push([column, options]); return this; },
      limit(value) { call.limit = value; return this; },
      async maybeSingle() { return { data: globalThis.__s4PaymentLimit.single, error: null }; },
    };
  } });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/sales-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replaceAll("from '@/lib/sales'", `from '${uri(salesSource)}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  const { salesDependencies } = await import(uri(compile(serverSource)));
  const deps = salesDependencies();
  assert.deepEqual(await deps.getEarliestActivePayment('TR000125'), payment);
  const [call] = state.calls;
  assert.equal(call.table, 'payment');
  assert.equal(call.columns, 'orno,paydate');
  assert.deepEqual(call.filters, [['transno', 'TR000125'], ['is_deleted', false]]);
  assert.deepEqual(call.order, [['paydate', { ascending: true }], ['orno', { ascending: true }]]);
  assert.equal(call.limit, 1);
  state.single = null;
  assert.equal(await deps.getEarliestActivePayment('TR000125'), null);
});
