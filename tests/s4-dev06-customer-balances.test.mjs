import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const source = await readFile(new URL('../lib/customer-balances.ts', import.meta.url), 'utf8');
const balancesModule = await import(uri(compile(source)));
const { loadCustomerBalancesPage } = balancesModule;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'admin', modules = ['sales']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role, modules: modules.map((code) => ({ code })), rights: [], unavailable: false,
});
const rows = [
  { customerNo: 'C0001', customerName: 'Acme', salesTotal: '20.00', paymentsTotal: '8.00', balance: '12.00' },
  { customerNo: 'C0002', customerName: null, salesTotal: null, paymentsTotal: '0.00', balance: null },
];
const deps = (overrides = {}) => ({
  getActor: async () => actor(),
  listCustomerBalances: async () => rows,
  ...overrides,
});

test('Customer balance page is available only to Admin/Superadmin with Sales access', async () => {
  for (const denied of [null, actor('user'), actor('admin', ['customer'])]) {
    assert.equal((await loadCustomerBalancesPage(deps({ getActor: async () => denied }))).kind,
      denied ? 'forbidden' : 'unauthenticated');
  }
  const result = await loadCustomerBalancesPage(deps());
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.balances, rows);
});

async function mockCustomerBalanceServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    calls: [], access: actor(),
    rows: {
      customer_payment_balance: [
        { custno: 'C0001', sales_total: '20.00', payments_total: '8.00', balance: '12.00' },
        { custno: 'C0002', sales_total: null, payments_total: '0.00', balance: null },
      ],
      customer: [{ custno: 'C0001', custname: 'Acme' }, { custno: 'C0002', custname: null }],
    },
  };
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({ from(table) {
    const call = { table, filters: [] };
    const query = {
      select(columns) { call.columns = columns; return this; },
      in(column, values) { call.filters.push([column, 'in', values]); return this; },
      order(column, options) { call.order = [column, options]; return this; },
      then(resolve, reject) {
        globalThis.__s4CustomerBalances.calls.push(call);
        return Promise.resolve({ data: globalThis.__s4CustomerBalances.rows[table] ?? [], error: null }).then(resolve, reject);
      },
    };
    return query;
  } });`);
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4CustomerBalances.access;');
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/customer-balances-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__s4CustomerBalances = state;
  const { customerBalanceDependencies } = await import(uri(compile(serverSource)));
  return { state, dependencies: customerBalanceDependencies() };
}

test('Balance adapter uses the DBA contract, joins Customer names once and preserves unavailable totals', async () => {
  const { state, dependencies } = await mockCustomerBalanceServer();
  const balances = await dependencies.listCustomerBalances();
  assert.deepEqual(balances, rows);
  const balanceQuery = state.calls.find((call) => call.table === 'customer_payment_balance');
  assert.equal(balanceQuery.columns, 'custno,sales_total,payments_total,balance');
  assert.deepEqual(state.calls.find((call) => call.table === 'customer').filters, [['custno', 'in', ['C0001', 'C0002']]]);
  assert.equal(state.calls.length, 2);
});

test('Customer balance screen shows the view values and Sales navigation exposes it only to managers', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/customer-balances/page.tsx', import.meta.url), 'utf8');
  const salesPage = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /loadCustomerBalancesPage/);
  assert.match(page, /row\.salesTotal/);
  assert.match(page, /row\.paymentsTotal/);
  assert.match(page, /row\.balance/);
  assert.match(salesPage, /customer-balances/);
  assert.match(salesPage, /canManagePayments/);
});

test('Customer balance screen explains the manager-only rule (no balance right in the 36-right catalogue)', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/customer-balances/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /import \{ isOverpaid, PAYMENTS_MANAGER_ONLY_NOTE \} from '@\/lib\/payments'/);
  assert.match(page, /<p role="note"[^>]*>\{PAYMENTS_MANAGER_ONLY_NOTE\}<\/p>/);
  const rights = await readFile(new URL('../lib/auth/user-rights.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(rights, /balance|payment/i);
});

test('Customer Balances shows $ amounts like the rest of Sales and flags overpaid balances', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/customer-balances/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /import \{ formatSalesAmount \} from '@\/lib\/sales-format'/);
  assert.match(page, /\{formatSalesAmount\(row\.salesTotal\) \?\? 'Unavailable'\}/);
  assert.match(page, /\{formatSalesAmount\(row\.paymentsTotal\) \?\? '—'\}/);
  assert.match(page, /\{formatSalesAmount\(row\.balance\) \?\? 'Unavailable'\}/);
  assert.doesNotMatch(page, />\{row\.(salesTotal|paymentsTotal|balance)( \?\?[^}]*)?\}</);
  assert.match(page, /\{isOverpaid\(row\.balance\) && <span[^>]*><StatusBadge status="Overpaid"/);
  const { formatSalesAmount } = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(
    await readFile(new URL('../lib/sales-format.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
  ).outputText).toString('base64')}`);
  assert.equal(formatSalesAmount('1234.5'), '$1,234.50');
  assert.equal(formatSalesAmount('-5.00'), '-$5.00');
});
