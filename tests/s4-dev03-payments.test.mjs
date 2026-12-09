import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const salesSource = (await readFile(new URL('../lib/sales.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`);
const salesModule = uri(compile(salesSource));
const paymentsSource = (await readFile(new URL('../lib/payments.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`)
  .replace("from '@/lib/sales'", `from '${salesModule}'`);
const paymentsModule = await import(uri(compile(paymentsSource)));
const {
  handleCreatePaymentRequest,
  handleListPaymentsRequest,
  handlePaymentStatusRequest,
  loadPaymentsPage,
  normalizePaymentAmount,
  isOverpaid,
  isPaymentBeforeSale,
} = paymentsModule;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'admin', modules = ['sales']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role, modules: modules.map((code) => ({ code })), rights: [], unavailable: false,
});
const sale = {
  transactionNo: 'TR000001', salesDate: '2026-01-20', customerNo: 'C0001', customerName: 'Acme',
  salesTotal: '15.63', paymentsTotal: '14.00', balance: '1.63', recordStatus: 'active', stamp: 'ADD system',
};
const payment = { receiptNo: 'OR000001', paymentDate: '2026-01-21', amount: '14.00', recordStatus: 'active', stamp: 'ADD system' };
const request = (body, origin = 'https://hope.example.test') => new Request('https://hope.example.test/api/sales/TR000001/payments', {
  method: 'POST', headers: { origin, 'content-type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
const statusRequest = (body, origin = 'https://hope.example.test') => new Request('https://hope.example.test/api/sales/TR000001/payments/OR000001/status', {
  method: 'PATCH', headers: { origin, 'content-type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
const deps = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  getSale: async () => sale,
  listPayments: async () => [payment],
  createPayment: async () => {},
  updatePaymentStatus: async () => true,
  ...overrides,
});

test('Payment amounts use the DECIMAL(10,2) scale and reject zero, negative, malformed and oversized values', () => {
  assert.equal(normalizePaymentAmount('00012.5'), '12.50');
  assert.equal(normalizePaymentAmount('0.01'), '0.01');
  for (const value of ['0', '0.00', '-1', '1.234', '1e2', '100000000.00', 1]) {
    assert.equal(normalizePaymentAmount(value), null, String(value));
  }
});

test('Payment creation stores only the receipt, date, amount and route-linked Sale', async () => {
  const writes = [];
  const response = await handleCreatePaymentRequest(request({ receiptNo: 'or000123', paymentDate: '2026-02-01', amount: '125.5' }), 'tr000001', deps({
    createPayment: async (...args) => writes.push(args),
  }));
  assert.equal(response.status, 201);
  assert.deepEqual(writes, [['TR000001', { receiptNo: 'OR000123', paymentDate: '2026-02-01', amount: '125.50' }]]);
  assert.deepEqual(await response.json(), { saved: true });

  for (const body of [
    { receiptNo: 'OR000124', paymentDate: '2026-02-01', amount: '0' },
    { receiptNo: 'OR000124', paymentDate: '2026-02-30', amount: '1.00' },
    { receiptNo: 'OR000124', paymentDate: '2026-02-01', amount: '1.00', transno: 'TR000002' },
  ]) {
    assert.equal((await handleCreatePaymentRequest(request(body), 'TR000001', deps({
      createPayment: async () => writes.push('unexpected'),
    }))).status, 400);
  }
  assert.equal(writes.length, 1);
});

test('Payments are Admin/Superadmin-only and require Sales access on every route', async () => {
  let writes = 0;
  for (const deniedActor of [null, actor('user'), actor('admin', ['customer'])]) {
    const response = await handleCreatePaymentRequest(request({ receiptNo: 'OR000001', paymentDate: '2026-01-20', amount: '1' }), 'TR000001', deps({
      getActor: async () => deniedActor,
      createPayment: async () => { writes += 1; },
    }));
    assert.ok([401, 403].includes(response.status));
  }
  assert.equal((await handleListPaymentsRequest('TR000001', deps({ getActor: async () => actor('user') }))).status, 403);
  assert.equal((await handleCreatePaymentRequest(request({ receiptNo: 'OR000001', paymentDate: '2026-01-20', amount: '1' }, 'https://attacker.test'), 'TR000001', deps())).status, 403);
  assert.equal(writes, 0);

  for (const role of ['admin', 'superadmin']) {
    assert.equal((await handleListPaymentsRequest('TR000001', deps({ getActor: async () => actor(role) }))).status, 200);
  }
});

test('Payment rejects inactive or unpriced Sales and maps duplicate receipt numbers safely', async () => {
  const payload = { receiptNo: 'OR000001', paymentDate: '2026-01-20', amount: '1.00' };
  assert.equal((await handleCreatePaymentRequest(request(payload), 'TR000001', deps({
    getSale: async () => ({ ...sale, recordStatus: 'inactive' }),
  }))).status, 404);
  const unpriced = await handleCreatePaymentRequest(request(payload), 'TR000001', deps({
    getSale: async () => ({ ...sale, salesTotal: null, balance: null }),
  }));
  assert.equal(unpriced.status, 409);
  assert.match((await unpriced.json()).error, /total or balance is unavailable/);
  assert.equal((await handleCreatePaymentRequest(request(payload), 'TR000001', deps({
    getSale: async () => ({ ...sale, balance: null }),
  }))).status, 409);
  const duplicate = await handleCreatePaymentRequest(request(payload), 'TR000001', deps({
    createPayment: async () => { throw { code: '23505' }; },
  }));
  assert.equal(duplicate.status, 409);
  assert.match((await duplicate.json()).error, /receipt number is already in use/);
  assert.equal((await handleCreatePaymentRequest(request(payload), 'bad', deps())).status, 404);
});

test('Payment status changes are manager-only, route-bound, and require an active Sale for restore', async () => {
  const changes = [];
  const deleted = await handlePaymentStatusRequest(statusRequest({ isDeleted: true }), 'TR000001', 'OR000001', deps({
    updatePaymentStatus: async (...args) => { changes.push(args); return true; },
  }));
  assert.equal(deleted.status, 200);
  assert.deepEqual(changes, [['TR000001', 'OR000001', true]]);

  const restored = await handlePaymentStatusRequest(statusRequest({ isDeleted: false }), 'TR000001', 'OR000001', deps({
    getActor: async () => actor('superadmin'),
    updatePaymentStatus: async (...args) => { changes.push(args); return true; },
  }));
  assert.equal(restored.status, 200);
  assert.deepEqual(changes[1], ['TR000001', 'OR000001', false]);

  for (const deniedActor of [null, actor('user'), actor('admin', ['customer'])]) {
    const denied = await handlePaymentStatusRequest(statusRequest({ isDeleted: true }), 'TR000001', 'OR000001', deps({
      getActor: async () => deniedActor,
      updatePaymentStatus: async () => { changes.push('unexpected'); return true; },
    }));
    assert.ok([401, 403].includes(denied.status));
  }
  assert.equal((await handlePaymentStatusRequest(statusRequest({ isDeleted: true }, 'https://attacker.test'),
    'TR000001', 'OR000001', deps())).status, 403);
  assert.equal((await handlePaymentStatusRequest(statusRequest({ isDeleted: true }), 'TR000002', 'OR000001',
    deps({ getSale: async (transactionNo) => transactionNo === 'TR000001' ? sale : null }))).status, 404);
  assert.equal((await handlePaymentStatusRequest(statusRequest('{'), 'TR000001', 'OR000001',
    deps())).status, 400);
  assert.equal((await handlePaymentStatusRequest(statusRequest({ isDeleted: false }), 'TR000001', 'OR000001',
    deps({ getSale: async () => ({ ...sale, recordStatus: 'inactive' }) }))).status, 409);
  const parentRace = await handlePaymentStatusRequest(statusRequest({ isDeleted: false }), 'TR000001', 'OR000001', deps({
    updatePaymentStatus: async () => { throw { code: '23514', message: 'active_parent_required' }; },
  }));
  assert.equal(parentRace.status, 409);
  assert.equal(changes.length, 2);
});

test('Payment list page denies regular Users and loads sale context, balance and payment rows for Admins', async () => {
  const denied = await loadPaymentsPage('TR000001', deps({ getActor: async () => actor('user') }));
  assert.equal(denied.kind, 'forbidden');
  const result = await loadPaymentsPage('TR000001', deps());
  assert.equal(result.kind, 'ok');
  assert.equal(result.sale.balance, '1.63');
  assert.deepEqual(result.payments, [payment]);
});

async function mockPaymentServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    calls: [], access: actor('admin'),
    rows: {
      sales: [{ transno: 'TR000001', salesdate: '2026-01-20', custno: 'C0001', is_deleted: false, stamp: 'ADD system' }],
      sales_active: [{ transno: 'TR000001' }],
      customer: [{ custname: 'Acme' }],
      sales_payment_balance: [{ transno: 'TR000001', sales_total: '15.63', payments_total: '14.00', balance: '1.63' }],
      payment: [{ orno: 'OR000001', paydate: '2026-01-21', amount: 14, is_deleted: false, stamp: 'ADD system' }],
    },
  };
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns) { call.columns = columns; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        order(column, options) { call.order = [...(call.order ?? []), [column, options]]; return this; },
        insert(values) { call.action = 'insert'; call.values = values; return this; },
        update(values) { call.action = 'update'; call.values = values; return this; },
        async maybeSingle() {
          globalThis.__s4PaymentServer.calls.push(call);
          return { data: globalThis.__s4PaymentServer.rows[table]?.[0] ?? null, error: null };
        },
        then(resolve, reject) {
          globalThis.__s4PaymentServer.calls.push(call);
          return Promise.resolve({ data: call.action ? {} : globalThis.__s4PaymentServer.rows[table] ?? [], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  });`);
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4PaymentServer.access;');
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const source = (await readFile(new URL('../lib/payments-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__s4PaymentServer = state;
  const { paymentDependencies } = await import(uri(compile(source)));
  return { state, dependencies: paymentDependencies() };
}

test('Supabase adapter reads the agreed text balance view and writes no client-controlled linkage', async () => {
  const { state, dependencies } = await mockPaymentServer();
  const recordSale = await dependencies.getSale('TR000001');
  assert.equal(recordSale.salesTotal, '15.63');
  assert.equal(recordSale.paymentsTotal, '14.00');
  assert.equal(recordSale.balance, '1.63');
  assert.deepEqual(await dependencies.listPayments('TR000001'), [payment]);
  await dependencies.createPayment('TR000001', { receiptNo: 'OR000002', paymentDate: '2026-01-22', amount: '1.00' });
  const insert = state.calls.find((call) => call.table === 'payment' && call.action === 'insert');
  assert.deepEqual(insert.values, { orno: 'OR000002', paydate: '2026-01-22', amount: '1.00', transno: 'TR000001' });
  await dependencies.updatePaymentStatus('TR000001', 'OR000001', false);
  const restore = state.calls.find((call) => call.table === 'payment' && call.action === 'update');
  assert.deepEqual(restore.values, { is_deleted: false });
  assert.deepEqual(restore.filters, [['transno', 'TR000001'], ['orno', 'OR000001'], ['is_deleted', true]]);
  assert.ok(state.calls.some((call) => call.table === 'sales_payment_balance' && /sales_total,payments_total,balance/.test(call.columns)));
  assert.ok(state.calls.some((call) => call.table === 'sales_active'));
});

test('Payment route and page keep UI access manager-only and show cumulative balance fields', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/payments/page.tsx', import.meta.url), 'utf8');
  const form = await readFile(new URL('../app/erp/modules/sales/payment-form.tsx', import.meta.url), 'utf8');
  const action = await readFile(new URL('../app/erp/modules/sales/payment-status-action.tsx', import.meta.url), 'utf8');
  const salesPage = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../app/api/sales/[transactionNo]/payments/route.ts', import.meta.url), 'utf8');
  const statusRoute = await readFile(new URL('../app/api/sales/[transactionNo]/payments/[receiptNo]/status/route.ts', import.meta.url), 'utf8');
  assert.match(page, /loadPaymentsPage/);
  assert.match(page, /sale\.paymentsTotal/);
  assert.match(page, /sale\.balance/);
  assert.match(page, /payment\.recordStatus/);
  assert.match(page, /PaymentStatusAction/);
  assert.match(form, /name="receiptNo"/);
  assert.match(form, /name="paymentDate"/);
  assert.match(form, /name="amount"/);
  assert.match(salesPage, /canManagePayments = isManager/);
  assert.match(salesPage, /\/payments/);
  assert.match(route, /handleCreatePaymentRequest/);
  assert.match(route, /handleListPaymentsRequest/);
  assert.match(action, /\/status/);
  assert.match(statusRoute, /handlePaymentStatusRequest/);
});

test('UI explains that Payments are manager-only because the 36-right catalogue has no Payment right', async () => {
  assert.match(paymentsModule.PAYMENTS_MANAGER_ONLY_NOTE, /Admin and Superadmin/);
  assert.match(paymentsModule.PAYMENTS_MANAGER_ONLY_NOTE, /36 rights/);
  const salesPage = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  assert.match(salesPage, /!canManagePayments && \(\s*<p role="note"[^>]*>\{PAYMENTS_MANAGER_ONLY_NOTE\}/);
  const paymentsPage = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/payments/page.tsx', import.meta.url), 'utf8');
  assert.match(paymentsPage, /\{PAYMENTS_MANAGER_ONLY_NOTE\}/);
  const rights = await readFile(new URL('../lib/auth/user-rights.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(rights, /payment/i);
});

test('Sales list puts Payments inside the single trailing Actions column; Payments page shows $ amounts', async () => {
  const salesPage = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const headers = [...salesPage.matchAll(/<Th(?: numeric)?>([^<]+)<\/Th>/g)].map((m) => m[1]);
  assert.deepEqual(headers.slice(-3), ['Status', 'Stamp', 'Actions']);
  assert.doesNotMatch(salesPage, />Payments<\/Th>|>Sale Detail<\/Th>|>Edit<\/Th>/);
  assert.match(salesPage, /hasRowActions = canOpenDetails \|\| canManagePayments \|\| canEditSale/);
  const actions = salesPage.match(/\{hasRowActions && <Td[^>]*>([\s\S]+?)<\/Td>\}/)[1];
  assert.match(actions, /canManagePayments && <LinkButton[^>]+href=\{`\/erp\/modules\/sales\/\$\{encodeURIComponent\(sale\.transactionNo\)\}\/payments`\}/);
  const page = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/payments/page.tsx', import.meta.url), 'utf8');
  for (const field of ['sale.salesTotal', 'sale.paymentsTotal', 'sale.balance', 'payment.amount']) {
    assert.match(page, new RegExp(`money\\(${field.replace('.', '\\.')}\\)`));
  }
  assert.match(page, /style: 'currency', currency: 'USD'/);
  const action = await readFile(new URL('../app/erp/modules/sales/payment-status-action.tsx', import.meta.url), 'utf8');
  assert.match(action, /'Restore' : 'Delete'/);
  assert.doesNotMatch(action, /Soft delete/);
});

test('Payment date cannot be before the Sales Date on create and restore', async () => {
  let writes = 0;
  const early = await handleCreatePaymentRequest(request({ receiptNo: 'OR000200', paymentDate: '2026-01-19', amount: '1.00' }), 'TR000001', deps({
    createPayment: async () => { writes += 1; },
  }));
  assert.equal(early.status, 400);
  assert.deepEqual(await early.json(), { error: 'Payment date cannot be before the Sales Date.' });
  const sameDay = await handleCreatePaymentRequest(request({ receiptNo: 'OR000201', paymentDate: '2026-01-20', amount: '1.00' }), 'TR000001', deps({
    createPayment: async () => { writes += 1; },
  }));
  assert.equal(sameDay.status, 201);
  assert.equal(writes, 1);

  let statusWrites = 0;
  const restore = await handlePaymentStatusRequest(statusRequest({ isDeleted: false }), 'TR000001', 'OR000001', deps({
    listPayments: async () => [{ ...payment, paymentDate: '2026-01-10', recordStatus: 'inactive' }],
    updatePaymentStatus: async () => { statusWrites += 1; return true; },
  }));
  assert.equal(restore.status, 409);
  assert.deepEqual(await restore.json(), { error: 'Payment date cannot be before the Sales Date.' });
  // Deleting such a payment stays possible.
  const remove = await handlePaymentStatusRequest(statusRequest({ isDeleted: true }), 'TR000001', 'OR000001', deps({
    listPayments: async () => [{ ...payment, paymentDate: '2026-01-10' }],
    updatePaymentStatus: async () => { statusWrites += 1; return true; },
  }));
  assert.equal(remove.status, 200);
  assert.equal(statusWrites, 1);
  assert.equal(isPaymentBeforeSale('2026-01-19', '2026-01-20'), true);
  assert.equal(isPaymentBeforeSale('2026-01-20', '2026-01-20'), false);
  assert.equal(isPaymentBeforeSale('2026-01-19', null), false);
});

test('Overpayment is allowed but flagged on the balance', async () => {
  const response = await handleCreatePaymentRequest(request({ receiptNo: 'OR000202', paymentDate: '2026-02-01', amount: '999.00' }), 'TR000001', deps());
  assert.equal(response.status, 201);
  assert.equal(isOverpaid('-0.01'), true);
  assert.equal(isOverpaid('0.00'), false);
  assert.equal(isOverpaid('1.63'), false);
  assert.equal(isOverpaid(null), false);
  const page = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/payments/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /const overpaid = isOverpaid\(sale\.balance\);/);
  assert.match(page, /\{overpaid && <StatusBadge status="Overpaid"/);
  assert.match(page, /<PaymentForm transactionNo=\{sale\.transactionNo\} salesDate=\{sale\.salesDate\} \/>/);
});

test('Payment form checks the Sales Date and delete/restore asks for confirmation', async () => {
  const form = await readFile(new URL('../app/erp/modules/sales/payment-form.tsx', import.meta.url), 'utf8');
  assert.match(form, /min=\{salesDate \?\? undefined\}/);
  assert.match(form, /if \(isPaymentBeforeSale\(String\(values\.get\('paymentDate'\) \?\? ''\), salesDate\)\) \{\s*setError\(PAYMENT_BEFORE_SALE_MESSAGE\);/);
  assert.ok(form.indexOf('PAYMENT_BEFORE_SALE_MESSAGE);') < form.indexOf('await fetch('));
  const action = await readFile(new URL('../app/erp/modules/sales/payment-status-action.tsx', import.meta.url), 'utf8');
  assert.match(action, /const verb = isDeleted \? 'restore' : 'delete';/);
  assert.match(action, /onClick=\{\(\) => setConfirming\(true\)\}/);
  assert.match(action, /\{confirming && <ConfirmDialog[\s\S]*Are you sure you want to \$\{verb\} this Payment\?[\s\S]*onConfirm=\{\(\) => \{ setConfirming\(false\); void changeStatus\(\); \}\}/);
});
