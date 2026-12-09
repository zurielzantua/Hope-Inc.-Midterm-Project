import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source, jsx = false) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: jsx ? ts.JsxEmit.ReactJSX : undefined },
}).outputText;
const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = Symbol.for("react.fragment");');

const erpModulesSource = await readFile(new URL('../lib/auth/erp-modules.ts', import.meta.url), 'utf8');
const erpModulesModule = uri(compile(erpModulesSource));
const { ERP_MODULES } = await import(erpModulesModule);

const authMock = uri(`
  export const authorizeRequest = async () => globalThis.__roleState.access;
  export const createSessionClient = async () => globalThis.__roleState.client;
`);
const adminMock = uri('export const createSupabaseAdminClient = () => globalThis.__roleState.admin;');
const configMock = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
const serverSource = (await readFile(new URL('../lib/auth/erp-modules-server.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/server'", `from '${authMock}'`)
  .replace("from '@/lib/supabase/server'", `from '${adminMock}'`)
  .replace("from '@/lib/supabase/config'", `from '${configMock}'`)
  .replace("from '@/lib/auth/erp-modules'", `from '${erpModulesModule}'`);
const { loadCurrentErpModules, hasAllErpRights } = await import(uri(compile(serverSource)));

const dashboardSource = await readFile(new URL('../lib/dashboard.ts', import.meta.url), 'utf8');
const dashboardModule = uri(compile(dashboardSource));
const { buildQuickActions, loadDashboardStats, visibleDashboardStats } = await import(dashboardModule);
const dashboardServerSource = (await readFile(new URL('../lib/dashboard-server.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/dashboard'", `from '${dashboardModule}'`)
  .replace("from '@/lib/supabase/server'", `from '${adminMock}'`)
  .replace("from '@/lib/supabase/config'", `from '${configMock}'`);
const { dashboardStatCounter } = await import(uri(compile(dashboardServerSource)));

const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

// Mirrors the seeded 36-right catalogue: customer 3, product 6, HR 13, sales 7, reports 7.
const catalogue = [
  ['customer', ['add_customer', 'edit_customer', 'delete_customer']],
  ['product', ['add_product', 'edit_product', 'delete_product', 'add_price', 'edit_price', 'delete_price']],
  ['human_resources', ['add_job', 'edit_job', 'delete_job', 'add_department', 'edit_department', 'delete_department',
    'add_employee', 'edit_employee', 'delete_employee', 'view_job_history', 'add_job_history', 'edit_job_history', 'delete_job_history']],
  ['sales', ['add_sale', 'edit_sale', 'delete_sale', 'view_sale_detail', 'add_sale_detail', 'edit_sale_detail', 'delete_sale_detail']],
  ['reports', ['top_customers', 'product_master_list', 'top_products', 'active_employees', 'all_employees', 'employee_job_history', 'top_sales']],
];
const userId = '22222222-2222-4222-8222-222222222222';

function setup(role) {
  const modules = catalogue.map(([code], index) => ({ module_id: index + 1, module_code: code, is_deleted: false }));
  let rightId = 0;
  const rights = catalogue.flatMap(([, codes], index) => codes.map((code) => ({
    right_id: ++rightId, module_id: index + 1, right_code: code, is_deleted: false,
  })));
  // A soft-deleted catalogue row must never be granted, even to managers.
  rights.push({ right_id: 99, module_id: 1, right_code: 'retired_right', is_deleted: true });
  const state = {
    access: { allowed: true, role },
    calls: [],
    rows: {
      user_permission: [{ auth_user_id: userId, right_id: 1, is_deleted: false }],
      right_catalog: rights,
      module: modules,
    },
  };
  state.client = { auth: { getUser: async () => ({ data: { user: { id: userId } }, error: null }) } };
  state.admin = {
    from(table) {
      const call = { table, filters: [], options: null };
      const query = {
        select(columns, options) { call.columns = columns; call.options = options ?? null; return this; },
        eq(column, value) { call.filters.push(['eq', column, value]); return this; },
        in(column, value) { call.filters.push(['in', column, value]); return this; },
        is(column, value) { call.filters.push(['is', column, value]); return this; },
        then(resolve, reject) {
          state.calls.push(call);
          if (state.failTable === table) {
            return Promise.resolve({ data: null, count: null, error: { message: 'private database detail' } }).then(resolve, reject);
          }
          const data = (state.rows[table] ?? []).filter((row) => call.filters.every(([kind, column, value]) =>
            kind === 'in' ? value.includes(row[column]) : row[column] === value));
          if (call.options?.head) return Promise.resolve({ data: null, count: state.counts?.[table] ?? data.length, error: null }).then(resolve, reject);
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };
  globalThis.__roleState = state;
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  return state;
}

test('Superadmin and Admin automatically receive all five modules and all 36 active rights', async () => {
  for (const role of ['superadmin', 'admin']) {
    const state = setup(role);
    state.rows.user_permission = []; // no rights rows assigned at all
    const access = await loadCurrentErpModules();
    assert.equal(access.unavailable, false);
    assert.equal(access.role, role);
    assert.deepEqual(access.modules.map(({ code }) => code), ERP_MODULES.map(({ code }) => code));
    assert.equal(access.rights.length, 36);
    assert.equal(access.rights.includes('retired_right'), false);
    assert.equal(state.calls.some(({ table }) => table === 'user_permission'), false);
    const rightCall = state.calls.find(({ table }) => table === 'right_catalog');
    assert.deepEqual(rightCall.filters, [['eq', 'is_deleted', false]]);
  }
  assert.equal(hasAllErpRights('admin'), true);
  assert.equal(hasAllErpRights('superadmin'), true);
  assert.equal(hasAllErpRights('user'), false);
  assert.equal(hasAllErpRights('Admin'), false);
});

test('Users keep rights-based access from their own user_permission rows', async () => {
  const state = setup('user');
  const access = await loadCurrentErpModules();
  assert.deepEqual(access.modules.map(({ code }) => code), ['customer']);
  assert.deepEqual(access.rights, ['add_customer']);
  assert.deepEqual(state.calls[0].filters, [['eq', 'auth_user_id', userId], ['eq', 'is_deleted', false]]);

  state.rows.user_permission = [];
  const empty = await loadCurrentErpModules();
  assert.deepEqual(empty.modules, []);
  assert.deepEqual(empty.rights, []);
});

test('the all-rights grant depends only on the server-verified role', async () => {
  const state = setup('superadmin');
  state.access = { allowed: false };
  assert.equal(await loadCurrentErpModules(), null);
  assert.equal(state.calls.length, 0);

  setup('admin').failTable = 'right_catalog';
  const failed = await loadCurrentErpModules();
  assert.equal(failed.unavailable, true);
  assert.deepEqual(failed.rights, []);
});

test('Quick Actions grey out missing modules and rights; Manage Users is for managers only', () => {
  const userActions = buildQuickActions({ role: 'user', modules: [{ code: 'customer' }, { code: 'reports' }], rights: ['edit_customer', 'top_sales'] });
  const byKey = Object.fromEntries(userActions.map((action) => [action.key, action]));
  assert.equal(byKey.customers.enabled, true);
  assert.equal(byKey['add-customer'].enabled, false);
  assert.equal(byKey['add-customer'].reason, 'Requires the matching right');
  assert.equal(byKey['human-resources'].enabled, false);
  assert.equal(byKey['human-resources'].reason, 'Module not assigned');
  assert.equal(byKey.reports.enabled, true);
  assert.equal(byKey.users, undefined);

  const allModules = ERP_MODULES.map(({ code }) => ({ code }));
  const allRights = catalogue.flatMap(([, codes]) => codes);
  for (const role of ['admin', 'superadmin']) {
    const actions = buildQuickActions({ role, modules: allModules, rights: allRights });
    assert.equal(actions.every((action) => action.enabled), true, role);
    assert.equal(actions.some((action) => action.key === 'users'), true);
  }
});

test('dashboard stats are live counts only for modules the user may use, and failures stay local', async () => {
  const visible = visibleDashboardStats({ modules: [{ code: 'product' }, { code: 'human_resources' }] });
  assert.deepEqual(visible.map(({ key }) => key), ['products', 'employees']);

  const requested = [];
  const stats = await loadDashboardStats({ modules: [{ code: 'customer' }, { code: 'product' }] }, async (key) => {
    requested.push(key);
    if (key === 'products') throw new Error('private database detail');
    return 12;
  });
  assert.deepEqual(requested, ['customers', 'products']);
  assert.deepEqual(stats.map(({ key, value }) => [key, value]), [['customers', 12], ['products', null]]);
  assert.deepEqual(await loadDashboardStats({ modules: [] }, async () => { throw new Error('must not run'); }), []);
});

test('stat counter issues exact head-only COUNT queries on active rows', async () => {
  const state = setup('admin');
  state.counts = { customer: 7, product: 41, employee: 18, sales: 120 };
  const count = dashboardStatCounter();
  assert.equal(await count('customers'), 7);
  assert.equal(await count('products'), 41);
  assert.equal(await count('employees'), 18);
  assert.equal(await count('sales'), 120);
  assert.deepEqual(state.calls.map(({ table, options, filters }) => [table, options, filters]), [
    ['customer', { count: 'exact', head: true }, [['eq', 'is_deleted', false]]],
    ['product', { count: 'exact', head: true }, [['eq', 'is_deleted', false]]],
    ['employee', { count: 'exact', head: true }, [['eq', 'is_deleted', false], ['is', 'sepdate', null]]],
    ['sales', { count: 'exact', head: true }, [['eq', 'is_deleted', false]]],
  ]);
  state.failTable = 'customer';
  await assert.rejects(() => count('customers'), (error) => error.message === 'private database detail');
  await assert.rejects(() => count('payments'), /Unknown dashboard stat/);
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

test('dashboard page renders live stat cards and greyed-out Quick Actions from server access', async () => {
  const pageSource = (await readFile(new URL('../app/erp/page.tsx', import.meta.url), 'utf8'))
    .replace("from '@/app/ui'", `from '${uri('export function EmptyState() {} export function LinkButton() {} export function Notice() {} export function PageHeader() {} export function Panel() {}')}'`)
    .replace("from 'next/link'", `from '${uri('export default function Link() {}')}'`)
    .replace("from 'next/navigation'", `from '${uri("export const redirect = (path) => { throw new Error('redirect:' + path); };")}'`)
    .replace("from '@/lib/auth/erp-modules-server'", `from '${uri('export const loadCurrentErpModules = async () => globalThis.__dashboardAccess;')}'`)
    .replace("from '@/lib/dashboard'", `from '${dashboardModule}'`)
    .replace("from '@/lib/dashboard-server'", `from '${uri('export const dashboardStatCounter = () => async (key) => ({ customers: 7, products: 41, employees: 18, sales: 120 })[key];')}'`)
    .replace("from './erp-shell'", `from '${uri('export const ErpShell = () => null;')}'`);
  const page = await import(uri(compile(pageSource, true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));

  globalThis.__dashboardAccess = null;
  await assert.rejects(() => page.default(), /redirect:\//);

  globalThis.__dashboardAccess = {
    role: 'user', modules: ERP_MODULES.filter(({ code }) => code === 'customer'), rights: ['edit_customer'], unavailable: false,
  };
  const tree = await page.default();
  const statCards = findElements(tree, (node) => node.type?.name === 'StatCard');
  assert.deepEqual(statCards.map((card) => [card.props.stat.key, card.props.stat.value]), [['customers', 7]]);
  const disabled = findElements(tree, (node) => node.props?.['aria-disabled'] === 'true');
  assert.ok(disabled.some((node) => node.props.children.includes('Human Resources')));
  assert.ok(disabled.some((node) => node.props.children.includes('Add Customer')));
  const links = findElements(tree, (node) => node.type?.name === 'Link').map((node) => node.props.href);
  assert.ok(links.includes('/erp/modules/customer'));
  assert.equal(links.includes('/erp/modules/human-resources'), false);
  assert.equal(links.includes('/erp/users'), false);
});
