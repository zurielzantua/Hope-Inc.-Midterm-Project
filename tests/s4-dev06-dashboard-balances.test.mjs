import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source, jsx = false) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: jsx ? ts.JsxEmit.ReactJSX : undefined },
}).outputText;
const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = Symbol.for("react.fragment");');

const dashboardModule = uri(compile(await readFile(new URL('../lib/dashboard.ts', import.meta.url), 'utf8')));
const { loadDashboardStats, summarizeSaleBalances, visibleDashboardStats } = await import(dashboardModule);

const adminMock = uri('export const createSupabaseAdminClient = () => globalThis.__balanceState.admin;');
const configMock = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
const serverSource = (await readFile(new URL('../lib/dashboard-server.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/dashboard'", `from '${dashboardModule}'`)
  .replace("from '@/lib/supabase/server'", `from '${adminMock}'`)
  .replace("from '@/lib/supabase/config'", `from '${configMock}'`);
const { dashboardStatCounter } = await import(uri(compile(serverSource)));

const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const sales = { code: 'sales' };
const customer = { code: 'customer' };

function setupBalances(rows) {
  const state = { calls: [], rows, fail: false };
  state.admin = {
    from(table) {
      const call = { table, columns: null, order: null, range: null };
      return {
        select(columns) { call.columns = columns; return this; },
        order(column, options) { call.order = [column, options]; return this; },
        range(from, to) { call.range = [from, to]; return this; },
        then(resolve, reject) {
          state.calls.push(call);
          if (state.fail) return Promise.resolve({ data: null, error: { message: 'private database detail' } }).then(resolve, reject);
          const [from, to] = call.range;
          return Promise.resolve({ data: state.rows.slice(from, to + 1), error: null }).then(resolve, reject);
        },
      };
    },
  };
  globalThis.__balanceState = state;
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  return state;
}

test('Open Orders and Revenue are visible only to managers with the Sales module', () => {
  const keys = (access) => visibleDashboardStats(access).map(({ key }) => key);
  for (const role of ['admin', 'superadmin']) {
    assert.deepEqual(keys({ role, modules: [customer, sales] }), ['customers', 'sales', 'openOrders', 'revenue']);
    assert.deepEqual(keys({ role, modules: [customer] }), ['customers']);
  }
  // Users never see balance-derived cards (no payment right exists in the 36-right catalogue).
  assert.deepEqual(keys({ role: 'user', modules: [customer, sales] }), ['customers', 'sales']);
  assert.deepEqual(keys({ modules: [sales] }), ['sales']);
});

test('summarizeSaleBalances uses exact cents, counts only positive balances, and refuses unpriced sales', () => {
  assert.deepEqual(summarizeSaleBalances([]), { openOrders: 0, revenue: '0.00' });
  assert.deepEqual(summarizeSaleBalances([
    { transno: 'TR000001', sales_total: '0.10', balance: '0.10' },
    { transno: 'TR000002', sales_total: '0.20', balance: '0.00' },
    { transno: 'TR000003', sales_total: '1184.72', balance: '-5.00' },
    { transno: 'TR000004', sales_total: '0.00', balance: '0.00' },
  ]), { openOrders: 1, revenue: '1185.02' });
  assert.deepEqual(summarizeSaleBalances([
    { transno: 'TR000001', sales_total: '10.00', balance: '10.00' },
    { transno: 'TR000075', sales_total: null, balance: null },
  ]), { openOrders: null, revenue: null });
  assert.throws(() => summarizeSaleBalances([{ transno: 'TR000001', sales_total: '-1.00', balance: '0.00' }]), /Invalid sale balance amount/);
  assert.throws(() => summarizeSaleBalances([{ transno: 'TR000001', sales_total: 10, balance: '0.00' }]), /Invalid sale balance amount/);
  assert.throws(() => summarizeSaleBalances([{ transno: 'TR000001', sales_total: null, balance: '1.00' }]), /Invalid sale balance row/);
  assert.throws(() => summarizeSaleBalances([null]), /Invalid sale balance row/);
});

test('stat counter reads sales_payment_balance once, pages through rows, and re-checks the manager gate', async () => {
  const rows = Array.from({ length: 1001 }, (_, index) => ({
    transno: `TR${String(index + 1).padStart(6, '0')}`,
    sales_total: '1.00',
    balance: index % 2 === 0 ? '1.00' : '0.00',
  }));
  const state = setupBalances(rows);
  const count = dashboardStatCounter({ role: 'admin', modules: [sales] });
  assert.deepEqual(await Promise.all([count('openOrders'), count('revenue')]), [501, '1001.00']);
  assert.deepEqual(state.calls.map(({ table, columns, order, range }) => [table, columns, order, range]), [
    ['sales_payment_balance', 'transno,sales_total,balance', ['transno', { ascending: true }], [0, 999]],
    ['sales_payment_balance', 'transno,sales_total,balance', ['transno', { ascending: true }], [1000, 1999]],
  ]);

  for (const access of [undefined, { role: 'user', modules: [sales] }, { role: 'superadmin', modules: [customer] }]) {
    const denied = setupBalances(rows);
    const deniedCount = dashboardStatCounter(access);
    await assert.rejects(() => deniedCount('openOrders'), /Sale balances are unavailable/);
    await assert.rejects(() => deniedCount('revenue'), /Sale balances are unavailable/);
    assert.equal(denied.calls.length, 0);
  }

  setupBalances([{ transno: 'TR000075', sales_total: null, balance: null }]);
  const unpriced = dashboardStatCounter({ role: 'superadmin', modules: [sales] });
  await assert.rejects(() => unpriced('revenue'), /unpriced/);

  const failing = setupBalances(rows);
  failing.fail = true;
  await assert.rejects(() => dashboardStatCounter({ role: 'admin', modules: [sales] })('openOrders'), (error) => error.message === 'private database detail');
});

test('loadDashboardStats keeps amounts as validated text and failures as Unavailable', async () => {
  const stats = await loadDashboardStats({ role: 'admin', modules: [sales] }, async (key) => (
    { sales: 120, openOrders: 37, revenue: key === 'revenue' ? '98765.40' : null }[key]
  ));
  assert.deepEqual(stats.map(({ key, value }) => [key, value]), [['sales', 120], ['openOrders', 37], ['revenue', '98765.40']]);
  const bad = await loadDashboardStats({ role: 'admin', modules: [sales] }, async (key) => {
    if (key === 'openOrders') throw new Error('private database detail');
    return key === 'revenue' ? 98765.4 : 1;
  });
  assert.deepEqual(bad.map(({ key, value }) => [key, value]), [['sales', 1], ['openOrders', null], ['revenue', null]]);
});

function findElements(node, predicate, found = []) {
  if (Array.isArray(node)) {
    for (const child of node) findElements(child, predicate, found);
    return found;
  }
  if (!node || typeof node !== 'object') return found;
  if (predicate(node)) found.push(node);
  if (node.props) findElements(node.props.children, predicate, found);
  return found;
}

test('dashboard page passes verified access to the counter and formats revenue as currency', async () => {
  const pageSource = (await readFile(new URL('../app/erp/page.tsx', import.meta.url), 'utf8'))
    .replace("from '@/app/ui'", `from '${uri('export function EmptyState() {} export function LinkButton() {} export function Notice() {} export function PageHeader() {} export function Panel() {}')}'`)
    .replace("from 'next/link'", `from '${uri('export default function Link() {}')}'`)
    .replace("from 'next/navigation'", `from '${uri("export const redirect = (path) => { throw new Error('redirect:' + path); };")}'`)
    .replace("from '@/lib/auth/erp-modules-server'", `from '${uri('export const loadCurrentErpModules = async () => globalThis.__dashboardAccess;')}'`)
    .replace("from '@/lib/dashboard'", `from '${dashboardModule}'`)
    .replace("from '@/lib/dashboard-server'", `from '${uri(`export const dashboardStatCounter = (access) => {
      globalThis.__counterAccess = access;
      return async (key) => ({ sales: 120, openOrders: 37, revenue: '98765.40' })[key];
    };`)}'`)
    .replace("from './erp-shell'", `from '${uri('export const ErpShell = () => null;')}'`);
  const page = await import(uri(compile(pageSource, true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));

  globalThis.__dashboardAccess = { role: 'admin', modules: [{ code: 'sales', name: 'Sales', href: '/erp/modules/sales', description: '' }], rights: [], unavailable: false };
  const tree = await page.default();
  assert.equal(globalThis.__counterAccess, globalThis.__dashboardAccess);
  const cards = findElements(tree, (node) => node.type?.name === 'StatCard');
  assert.deepEqual(cards.map((card) => [card.props.stat.key, card.props.stat.value]), [['sales', 120], ['openOrders', 37], ['revenue', '98765.40']]);
  const rendered = cards.map((card) => card.type(card.props));
  const text = JSON.stringify(rendered);
  assert.match(text, /\$98,765\.40/);
  assert.match(text, /Open Orders/);

  globalThis.__dashboardAccess = { ...globalThis.__dashboardAccess, role: 'user' };
  const userTree = await page.default();
  assert.deepEqual(findElements(userTree, (node) => node.type?.name === 'StatCard').map((card) => card.props.stat.key), ['sales']);
});
