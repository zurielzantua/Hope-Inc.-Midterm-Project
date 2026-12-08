import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source, jsx = false) => ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    jsx: jsx ? ts.JsxEmit.ReactJSX : undefined,
  },
}).outputText;

const listSource = await readFile(new URL('../lib/customer-list.ts', import.meta.url), 'utf8');
const listModule = uri(compile(listSource));
const { loadCustomerList, handleCustomerListRequest, customerSearchFilter } = await import(listModule);
const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__customerListState.access;');
const adminModule = uri('export const createSupabaseAdminClient = () => globalThis.__customerListState.client;');
const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'sb_publishable_test' });");
const statusTabsSource = await readFile(new URL('../lib/status-tabs.ts', import.meta.url), 'utf8');
const statusTabsModule = uri(compile(statusTabsSource));
const { statusTabHref, statusCountsFrom } = await import(statusTabsModule);
const serverSource = (await readFile(new URL('../lib/customer-list-server.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
  .replace("from '@/lib/customer-list'", `from '${listModule}'`)
  .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
  .replace("from '@/lib/supabase/config'", `from '${configModule}'`)
  .replace("from '@/lib/status-tabs'", `from '${statusTabsModule}'`);
const serverModule = await import(uri(compile(serverSource)));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const customerModule = { code: 'customer' };
const activeRow = {
  custno: 'C0001', custname: 'Acme Clinic', address: '42 Main Street', payterm: '30D',
  is_deleted: false, stamp: 'EDIT actor 2026-11-21 10:00 AM',
};
const inactiveRow = {
  custno: 'C0002', custname: 'Northshore Medical', address: '80 Pine Street', payterm: 'COD',
  is_deleted: true, stamp: 'DELETE actor 2026-11-20 02:40 PM',
};

function setup({ role = 'admin', modules = [customerModule], unavailable = false, errorTable } = {}) {
  const state = {
    access: { role, modules, unavailable },
    calls: [],
    rows: { customer: [activeRow, inactiveRow], customer_active: [activeRow] },
    errorTable,
  };
  state.client = {
    from(table) {
      const queryState = { table, columns: '', filters: [], search: null, order: null, count: null, head: false };
      const query = {
        select(columns, options = {}) {
          queryState.columns = columns;
          queryState.count = options.count ?? null;
          queryState.head = options.head === true;
          return this;
        },
        eq(column, value) { queryState.filters.push([column, value]); return this; },
        or(expression) { queryState.search = expression; return this; },
        order(column, options) { queryState.order = [column, options]; return this; },
        then(resolve, reject) {
          state.calls.push(queryState);
          if (state.errorTable === table) {
            return Promise.resolve({ data: null, error: { message: 'private database detail' } }).then(resolve, reject);
          }
          const data = (state.rows[table] ?? []).filter((row) => queryState.filters.every(([column, value]) => row[column] === value));
          if (queryState.head) return Promise.resolve({ data: null, count: data.length, error: null }).then(resolve, reject);
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };
  globalThis.__customerListState = state;
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  return state;
}

const listCalls = (state) => state.calls.filter((call) => !call.head);
const countCalls = (state) => state.calls.filter((call) => call.head);

function request(url) {
  return new Request(`https://hope.example.test${url}`);
}

test('Admin and Superadmin receive status and stamp for active, inactive, and all filters', async () => {
  for (const role of ['admin', 'superadmin']) {
    const state = setup({ role });
    const deps = serverModule.customerListDependencies();
    const defaultView = await loadCustomerList({}, deps);
    assert.equal(defaultView.kind, 'ok');
    assert.equal(defaultView.filters.status, 'all');
    assert.equal(defaultView.customers.length, 2);

    const active = await loadCustomerList({ status: 'active' }, deps);
    assert.equal(active.kind, 'ok');
    assert.deepEqual(active.customers.map((row) => row.status), ['active']);
    assert.equal(active.customers[0].stamp, activeRow.stamp);
    assert.deepEqual(listCalls(state)[1].filters, [['is_deleted', false]]);
    assert.match(listCalls(state)[1].columns, /is_deleted,stamp/);

    const inactive = await loadCustomerList({ status: 'inactive' }, deps);
    assert.deepEqual(inactive.customers.map((row) => row.customerNo), ['C0002']);
    assert.deepEqual(listCalls(state)[2].filters, [['is_deleted', true]]);

    const all = await loadCustomerList({ status: 'all' }, deps);
    assert.equal(all.customers.length, 2);
    assert.deepEqual(listCalls(state)[3].filters, []);
  }
});

test('User requests always use active view and never receive status or stamp', async () => {
  const state = setup({ role: 'user' });
  const result = await loadCustomerList({ status: 'inactive' }, serverModule.customerListDependencies());
  assert.equal(result.kind, 'ok');
  assert.equal(result.filters.status, 'active');
  assert.deepEqual(result.customers, [{
    customerNo: 'C0001', name: 'Acme Clinic', address: '42 Main Street', paymentTerms: '30D',
  }]);
  assert.equal(listCalls(state)[0].table, 'customer_active');
  assert.equal(listCalls(state)[0].columns, 'custno,custname,address,payterm');
  assert.deepEqual(listCalls(state)[0].filters, []);

  const response = await handleCustomerListRequest(
    request('/api/customer?role=admin&status=inactive'),
    serverModule.customerListDependencies(),
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'active');
  assert.equal(body.customers.some((customer) => customer.status === 'inactive'), false);
});

test('search filters ID, name, address, and payment terms with a safely quoted literal', async () => {
  const state = setup();
  const result = await loadCustomerList({ search: '42, Main' }, serverModule.customerListDependencies());
  assert.equal(result.kind, 'ok');
  assert.deepEqual([...listCalls(state)[0].search.matchAll(/([a-z]+)\.ilike\./g)].map((match) => match[1]), [
    'custno', 'custname', 'address', 'payterm',
  ]);
  assert.ok(listCalls(state)[0].search.includes('address.ilike."%42, Main%"'));

  const hostileSearch = 'x),status.eq.false';
  const expression = customerSearchFilter(hostileSearch);
  assert.equal(expression, [
    'custno.ilike."%x),status.eq.false%"',
    'custname.ilike."%x),status.eq.false%"',
    'address.ilike."%x),status.eq.false%"',
    'payterm.ilike."%x),status.eq.false%"',
  ].join(','));
  assert.ok(customerSearchFilter('100%_').includes('"%100\\\\%\\\\_%"'));
  assert.ok(customerSearchFilter('a"b').includes('"%a\\"b%"'));
  assert.ok(customerSearchFilter('a\\b').includes('"%a\\\\\\\\b%"'));
});

test('unauthorized and non-Customer-module API requests are denied before database access', async () => {
  const state = setup();
  state.access = null;
  let response = await handleCustomerListRequest(request('/api/customer'), serverModule.customerListDependencies());
  assert.equal(response.status, 401);
  assert.equal(state.calls.length, 0);

  state.access = { role: 'user', modules: [{ code: 'reports' }], unavailable: false };
  response = await handleCustomerListRequest(request('/api/customer'), serverModule.customerListDependencies());
  assert.equal(response.status, 403);
  assert.equal(state.calls.length, 0);
});

test('API validates repeated, oversized, and invalid filters without querying customer data', async () => {
  const state = setup();
  for (const url of [
    '/api/customer?q=one&q=two',
    `/api/customer?q=${'x'.repeat(101)}`,
    '/api/customer?status=deleted',
  ]) {
    const response = await handleCustomerListRequest(request(url), serverModule.customerListDependencies());
    assert.equal(response.status, 400);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }
  assert.equal(state.calls.length, 0);
});

test('database and configuration errors fail closed without leaking details', async () => {
  const state = setup({ errorTable: 'customer' });
  let response = await handleCustomerListRequest(request('/api/customer'), serverModule.customerListDependencies());
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /private database detail/);

  setup();
  delete process.env.SUPABASE_SECRET_KEY;
  response = await handleCustomerListRequest(request('/api/customer'), serverModule.customerListDependencies());
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /Server authentication configuration missing/);
});

test('customer API responses are non-cacheable and omit restricted fields for Users', async () => {
  setup({ role: 'user' });
  const response = await handleCustomerListRequest(request('/api/customer?status=all'), serverModule.customerListDependencies());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const body = await response.json();
  assert.equal(body.status, 'active');
  assert.equal('stamp' in body.customers[0], false);
  assert.equal('status' in body.customers[0], false);
});

test('Customer page is a force-dynamic protected route backed by the same authorized loader', async () => {
  const pageSource = (await readFile(new URL('../app/erp/modules/customer/page.tsx', import.meta.url), 'utf8'))
    .replace("from 'next/link'", `from '${uri('export default function Link() {}')}'`)
    .replace("from 'next/navigation'", `from '${uri("export const redirect = (path) => { throw new Error('redirect:' + path); }; export const notFound = () => { throw new Error('not-found'); };")}'`)
    .replace("from '@/lib/customer-list-server'", `from '${uri('export const customerListDependencies = () => ({});')}'`)
    .replace("from '@/lib/customer-list'", `from '${uri('export const loadCustomerList = async () => globalThis.__customerPageResult;')}'`)
    .replace("from './customer-status-action'", `from '${uri('export const CustomerStatusAction = () => null;')}'`)
    .replace("from '../../erp-shell'", `from '${uri('export const ErpShell = () => null;')}'`)
    .replace("from '../../status-tabs'", `from '${uri('export const StatusTabs = () => null;')}'`)
    .replace("from '../../live-search'", `from '${uri('export const LiveSearch = () => null;')}'`)
    .replace("from '@phosphor-icons/react/dist/ssr'", `from '${uri('export function Plus() {}')}'`)
    .replace("from '@/app/ui'", `from '${uri(['EmptyState', 'LinkButton', 'Notice', 'PageHeader', 'RowActions', 'RowHeader', 'StatusBadge', 'Table', 'Td', 'Th', 'THead', 'Toolbar']
      .map((name) => `export function ${name}() {}`).join('\n') + '\nexport const rowClass = (inactive) => (inactive ? "bg-inactive" : "bg-surface");')}'`);
  const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = Symbol.for("react.fragment");');
  const pageModule = await import(uri(compile(pageSource, true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));

  globalThis.__customerPageResult = { kind: 'unauthenticated' };
  await assert.rejects(() => pageModule.default({ searchParams: Promise.resolve({}) }), /redirect:\//);
  globalThis.__customerPageResult = { kind: 'forbidden' };
  await assert.rejects(() => pageModule.default({ searchParams: Promise.resolve({}) }), /not-found/);
  globalThis.__customerPageResult = {
    kind: 'ok', access: { role: 'user', modules: [] }, filters: { search: '', status: 'active' }, customers: [],
  };
  const page = await pageModule.default({ searchParams: Promise.resolve({}) });
  assert.equal(page.props.currentPath, '/erp/modules/customer');
  assert.equal(findElements(page, (node) => node.type?.name === 'StatusTabs').length, 0);
  assert.equal(findElements(page, (node) => node.type === 'select').length, 0);

  globalThis.__customerPageResult = {
    kind: 'ok', access: { role: 'admin', modules: [], rights: [] }, filters: { search: 'Acme', status: 'inactive' }, customers: [],
    counts: { active: 3, inactive: 1, all: 4 },
  };
  const managerPage = await pageModule.default({ searchParams: Promise.resolve({ status: 'inactive', q: 'Acme' }) });
  const tabs = findElements(managerPage, (node) => node.type?.name === 'StatusTabs');
  assert.equal(tabs.length, 1);
  assert.deepEqual(tabs[0].props.counts, { active: 3, inactive: 1, all: 4 });
  assert.equal(tabs[0].props.current, 'inactive');
  assert.equal(tabs[0].props.search, 'Acme');
  assert.equal(tabs[0].props.basePath, '/erp/modules/customer');
  assert.equal(findElements(managerPage, (node) => node.type === 'select').length, 0);
  // Search as you type (guide Fig. 9, callout 2): no Search/Clear buttons; the status tab is kept.
  const search = findElements(managerPage, (node) => node.type?.name === 'LiveSearch');
  assert.equal(search.length, 1);
  assert.equal(search[0].props.initialValue, 'Acme');
  assert.equal(search[0].props.action, '/erp/modules/customer');
  assert.deepEqual(search[0].props.hiddenFields, { status: 'inactive' });
  assert.equal(findElements(managerPage, (node) => node.type === 'button').length, 0);
  const userSearch = findElements(page, (node) => node.type?.name === 'LiveSearch');
  assert.deepEqual(userSearch[0].props.hiddenFields, {});
  // Empty lists explain themselves with a next step (shared EmptyState), never a bare table.
  assert.equal(findElements(page, (node) => node.type?.name === 'EmptyState').length, 1);
  assert.equal(findElements(page, (node) => node.type === 'table' || node.type?.name === 'Table').length, 0);
  const noResults = findElements(managerPage, (node) => node.type?.name === 'EmptyState');
  assert.equal(noResults[0].props.kind, 'no-results');
});

test('Customer API route delegates list and create requests to their authorization handlers', async () => {
  const mutationModule = uri(`export const handleCreateCustomerRequest = async () => new Response('created', { status: 201 });`);
  const mutationServerModule = uri('export const customerMutationDependencies = () => ({});');
  const routeSource = (await readFile(new URL('../app/api/customer/route.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/customer-mutations'", `from '${mutationModule}'`)
    .replace("from '@/lib/customer-mutations-server'", `from '${mutationServerModule}'`)
    .replace("from '@/lib/customer-list'", `from '${listModule}'`)
    .replace("from '@/lib/customer-list-server'", `from '${uri('export const customerListDependencies = () => globalThis.__customerRouteState.deps;')}'`);
  const route = await import(uri(compile(routeSource)));
  const state = setup();
  state.access = null;
  globalThis.__customerRouteState = { deps: serverModule.customerListDependencies() };
  try {
    const response = await route.GET(request('/api/customer?role=admin'));
    assert.equal(response.status, 401);
    assert.equal(state.calls.length, 0);
    const created = await route.POST(request('/api/customer', { customerNo: 'C0091' }));
    assert.equal(created.status, 201);
  } finally {
    delete globalThis.__customerRouteState;
  }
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

test('Admin and Superadmin get server-side Active / Inactive / All counts with exact head queries', async () => {
  for (const role of ['admin', 'superadmin']) {
    const state = setup({ role });
    const result = await loadCustomerList({ status: 'active' }, serverModule.customerListDependencies());
    assert.equal(result.kind, 'ok');
    assert.deepEqual(result.counts, { active: 1, inactive: 1, all: 2 });
    const counts = countCalls(state);
    assert.equal(counts.length, 2);
    for (const call of counts) {
      assert.equal(call.table, 'customer');
      assert.equal(call.count, 'exact');
      assert.equal(call.head, true);
      assert.equal(call.search, null);
    }
    assert.deepEqual(counts.map((call) => call.filters), [[['is_deleted', false]], [['is_deleted', true]]]);

    const response = await handleCustomerListRequest(request('/api/customer?status=all'), serverModule.customerListDependencies());
    assert.deepEqual((await response.json()).counts, { active: 1, inactive: 1, all: 2 });
  }
});

test('status counts follow the current search like the HR list', async () => {
  for (const role of ['admin', 'superadmin']) {
    const state = setup({ role });
    const result = await loadCustomerList({ status: 'active', search: '  Acme ' }, serverModule.customerListDependencies());
    assert.equal(result.kind, 'ok');
    const counts = countCalls(state);
    assert.equal(counts.length, 2);
    for (const call of counts) assert.equal(call.search, customerSearchFilter('Acme'));
    assert.deepEqual(counts.map((call) => call.filters), [[['is_deleted', false]], [['is_deleted', true]]]);
    // The list and the counts use the same search filter.
    assert.equal(listCalls(state)[0].search, counts[0].search);
  }
});

test('Users get no status counts and no count queries', async () => {
  const state = setup({ role: 'user' });
  const result = await loadCustomerList({}, serverModule.customerListDependencies());
  assert.equal(result.kind, 'ok');
  assert.equal(result.counts, null);
  assert.equal(countCalls(state).length, 0);
  const response = await handleCustomerListRequest(request('/api/customer'), serverModule.customerListDependencies());
  assert.equal('counts' in (await response.json()), false);
});

test('status count failures fail closed', async () => {
  const state = setup();
  state.client.from = ((original) => (table) => {
    const query = original(table);
    const select = query.select;
    query.select = function (columns, options) {
      if (options?.head) return { eq: async () => ({ data: null, count: null, error: { message: 'private count detail' } }) };
      return select.call(this, columns, options);
    };
    return query;
  })(state.client.from);
  const response = await handleCustomerListRequest(request('/api/customer'), serverModule.customerListDependencies());
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /private count detail/);
});

test('status tab links keep the search and only use known statuses', () => {
  assert.equal(statusTabHref('/erp/modules/customer', 'inactive'), '/erp/modules/customer?status=inactive');
  assert.equal(statusTabHref('/erp/modules/customer', 'all', 'a&b c'), '/erp/modules/customer?status=all&q=a%26b+c');
  assert.deepEqual(statusCountsFrom(5, 2), { active: 5, inactive: 2, all: 7 });
  assert.throws(() => statusCountsFrom(null, 2), /Invalid status count/);
  assert.throws(() => statusCountsFrom(-1, 2), /Invalid status count/);
});

test('status tabs component renders labelled links with counts and marks the current tab', async () => {
  const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = Symbol.for("react.fragment");');
  const linkModule = uri('export default function Link() {}');
  // StatusTabs renders the shared RecordStatusTabs (one tab component for every list).
  const recordTabsModule = uri(compile((await readFile(new URL('../app/erp/record-status-tabs.tsx', import.meta.url), 'utf8'))
    .replace("from 'next/link'", `from '${linkModule}'`), true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`));
  const source = (await readFile(new URL('../app/erp/status-tabs.tsx', import.meta.url), 'utf8'))
    .replace("from 'next/link'", `from '${linkModule}'`)
    .replace("from '@/lib/status-tabs'", `from '${statusTabsModule}'`)
    .replace("from './record-status-tabs'", `from '${recordTabsModule}'`);
  const { StatusTabs } = await import(uri(compile(source, true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));
  const tree = StatusTabs({ basePath: '/erp/modules/customer', label: 'Customer status', current: 'active', counts: { active: 3, inactive: 1, all: 4 } });
  const links = findElements(tree, (node) => node.type?.name === 'Link');
  assert.deepEqual(links.map((link) => link.props.href), [
    '/erp/modules/customer?status=active', '/erp/modules/customer?status=inactive', '/erp/modules/customer?status=all',
  ]);
  assert.deepEqual(links.map((link) => link.props.children.join('')), ['Active (3)', 'Inactive (1)', 'All (4)']);
  assert.deepEqual(links.map((link) => link.props['aria-current']), ['page', undefined, undefined]);
});
