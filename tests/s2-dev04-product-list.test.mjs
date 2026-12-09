import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source, jsx = false) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: jsx ? ts.JsxEmit.ReactJSX : undefined },
}).outputText;
const statusTabsModule = uri(compile(await readFile(new URL('../lib/status-tabs.ts', import.meta.url), 'utf8')));
const listSource = await readFile(new URL('../lib/product-list.ts', import.meta.url), 'utf8');
const listModule = uri(compile(listSource));
const { loadProductList, handleProductListRequest, productSearchFilter } = await import(listModule);
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const priceSource = (await readFile(new URL('../lib/price-history.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`);
const priceModule = uri(compile(priceSource));
const serverMock = uri(`export const loadCurrentErpModules = async () => globalThis.__productListServer.access;`);
const adminMock = uri(`export const createSupabaseAdminClient = (...args) => {
  globalThis.__productListServer.adminArgs = args;
  return globalThis.__productListServer.admin;
};`);
const configMock = uri(`export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });`);
const priceDateMock = uri("export const todayInManila = () => '2026-11-22';");
const serverSource = (await readFile(new URL('../lib/product-list-server.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/erp-modules-server'", `from '${serverMock}'`)
  .replace("from '@/lib/price-history'", `from '${priceModule}'`)
  .replace("from '@/lib/price-history-server'", `from '${priceDateMock}'`)
  .replace("from '@/lib/product-list'", `from '${listModule}'`)
  .replace("from '@/lib/supabase/server'", `from '${adminMock}'`)
  .replace("from '@/lib/supabase/config'", `from '${configMock}'`)
  .replace("from '@/lib/status-tabs'", `from '${statusTabsModule}'`);
const { productListDependencies } = await import(uri(compile(serverSource)));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const moduleAccess = (role = 'user', modules = ['product'], unavailable = false, rights = []) => ({
  role, modules: modules.map((code) => ({ code })), rights, unavailable,
});

function listDeps(access, products = [], counts = { active: 2, inactive: 1, all: 3 }) {
  const calls = [];
  const countRequests = [];
  return {
    calls,
    countRequests,
    getAccess: async () => access,
    listProducts: async (query) => { calls.push(query); return products; },
    countProducts: async () => { countRequests.push(true); return counts; },
  };
}

function request(path) {
  return new Request(`https://hope.example.test${path}`);
}

test('User is restricted to active product results and module access is server-derived', async () => {
  const deps = listDeps(moduleAccess('user'), [{ productCode: 'P00001', description: 'Widget', unit: 'ea' }]);
  const result = await loadProductList({ search: 'widget' }, deps);
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.filters, { search: 'widget', status: 'active' });
  assert.deepEqual(deps.calls, [{ role: 'user', search: 'widget', status: 'active' }]);
});

test('Product action rights from the verified server access are carried to the page', async () => {
  const rights = ['view_product', 'add_product'];
  const result = await loadProductList({}, listDeps(moduleAccess('user', ['product'], false, rights)));
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.access.rights, rights);
});

test('Admins and Superadmins receive their selected Active, Inactive, or All filter', async () => {
  for (const role of ['admin', 'superadmin']) {
    for (const status of ['active', 'inactive', 'all']) {
      const deps = listDeps(moduleAccess(role));
      const result = await loadProductList({ status }, deps);
      assert.equal(result.kind, 'ok', `${role} ${status}`);
      assert.equal(deps.calls[0].role, role);
      assert.equal(deps.calls[0].status, status);
    }
  }
});

test('User cannot obtain inactive products by sending a status or forged role query', async () => {
  for (const status of ['inactive', 'all']) {
    // Like Customers and HR, the status is ignored for Users instead of refused.
    const deps = listDeps(moduleAccess('user'));
    const response = await handleProductListRequest(request(`/api/product?role=admin&status=${status}`), deps);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'active');
    assert.equal('counts' in body, false);
    assert.deepEqual(deps.calls, [{ role: 'user', search: '', status: 'active' }]);
    assert.equal(deps.countRequests.length, 0);

    const pageDeps = listDeps(moduleAccess('user'));
    const result = await loadProductList({ status }, pageDeps);
    assert.equal(result.kind, 'ok');
    assert.equal(result.filters.status, 'active');
  }
  // An unknown status is still a bad request for every role.
  const invalid = await handleProductListRequest(request('/api/product?status=deleted'), listDeps(moduleAccess('user')));
  assert.equal(invalid.status, 400);
});

test('Unauthenticated and unassigned module requests are rejected before data access', async () => {
  const unauthenticated = listDeps(null);
  assert.equal((await handleProductListRequest(request('/api/product'), unauthenticated)).status, 401);
  assert.equal(unauthenticated.calls.length, 0);

  const unassigned = listDeps(moduleAccess('admin', ['customer']));
  assert.equal((await handleProductListRequest(request('/api/product?status=all'), unassigned)).status, 403);
  assert.equal(unassigned.calls.length, 0);
});

test('Invalid, repeated, overlong, and control-character filters return 400', async () => {
  const deps = listDeps(moduleAccess('admin'));
  for (const path of [
    '/api/product?q=one&q=two',
    '/api/product?status=active&status=all',
    `/api/product?q=${'x'.repeat(101)}`,
    '/api/product?q=%00',
    '/api/product?status=unknown',
  ]) {
    const response = await handleProductListRequest(request(path), deps);
    assert.equal(response.status, 400, path);
  }
  assert.equal(deps.calls.length, 0);
});

test('Database failures return a private generic error without leaking details', async () => {
  const deps = {
    getAccess: async () => moduleAccess('admin'),
    listProducts: async () => { throw new Error('private Supabase detail'); },
    countProducts: async () => ({ active: 0, inactive: 0, all: 0 }),
  };
  const response = await handleProductListRequest(request('/api/product'), deps);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), { error: 'Product records are temporarily unavailable.' });
});

test('Search targets product code, description, and unit while quoting filter syntax', () => {
  const filter = productSearchFilter('P1,description.eq.x")');
  assert.equal((filter.match(/\.ilike\./g) ?? []).length, 3);
  assert.match(filter, /^prodcode\.ilike\."/);
  assert.match(filter, /description\.ilike\./);
  assert.match(filter, /unit\.ilike\./);
  assert.match(filter, /\\"/);
});

function setupServer({ rows = {}, error, rpcRows = [], rpcError } = {}) {
  const state = { access: moduleAccess('user'), calls: [], rpcCalls: [], rows, error, rpcRows, rpcError };
  state.admin = {
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns, options) {
          call.columns = columns;
          if (options) call.options = options;
          return this;
        },
        eq(column, value) { call.filters.push(['eq', column, value]); return this; },
        or(filter) { call.or = filter; return this; },
        order(column, options) { call.order = [column, options]; return this; },
        then(resolve, reject) {
          state.calls.push(call);
          const errorResult = state.error ? { message: 'private database detail' } : null;
          if (call.options?.head) {
            const value = call.filters.find(([, column]) => column === 'is_deleted')?.[2];
            const count = errorResult ? null : (state.rows[table] ?? []).filter((row) => row.is_deleted === value).length;
            return Promise.resolve({ data: null, count, error: errorResult }).then(resolve, reject);
          }
          return Promise.resolve({ data: errorResult ? null : state.rows[table] ?? [], error: errorResult }).then(resolve, reject);
        },
      };
      return query;
    },
    async rpc(name, args) {
      state.rpcCalls.push({ name, args });
      return state.rpcError
        ? { data: null, error: state.rpcError }
        : { data: state.rpcRows, error: null };
    },
  };
  globalThis.__productListServer = state;
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  return state;
}

test('User data path batches active product prices as of Manila today', async () => {
  const state = setupServer({
    rows: { product_active: [
      { prodcode: 'P00001', description: 'Widget', unit: 'ea' },
      { prodcode: 'P00002', description: 'Gadget', unit: 'pc' },
    ] },
    rpcRows: [
      { prodcode: 'P00002', unitprice: '12.50' },
      { prodcode: 'P00001', unitprice: 5 },
    ],
  });
  const result = await productListDependencies().listProducts({ role: 'user', status: 'active', search: '' });
  assert.deepEqual(state.calls[0], {
    table: 'product_active', columns: 'prodcode,description,unit', filters: [], order: ['prodcode', { ascending: true }],
  });
  assert.deepEqual(result, [
    { productCode: 'P00001', description: 'Widget', unit: 'ea', currentPrice: '5.00' },
    { productCode: 'P00002', description: 'Gadget', unit: 'pc', currentPrice: '12.50' },
  ]);
  assert.deepEqual(state.rpcCalls, [{
    name: 'product_prices_as_of', args: { p_prod_codes: ['P00001', 'P00002'], p_as_of: '2026-11-22' },
  }]);
});

test('No eligible price remains distinct from a batch RPC failure', async () => {
  setupServer({ rows: { product_active: [{ prodcode: 'P00001', description: 'Widget', unit: 'ea' }] } });
  const [product] = await productListDependencies().listProducts({ role: 'user', status: 'active', search: '' });
  assert.equal(product.currentPrice, null);

  setupServer({
    rows: { product_active: [{ prodcode: 'P00001', description: 'Widget', unit: 'ea' }] },
    rpcRows: [{ prodcode: 'P00001', unitprice: null }],
  });
  const [nullablePriceProduct] = await productListDependencies().listProducts({ role: 'user', status: 'active', search: '' });
  assert.equal(nullablePriceProduct.currentPrice, null);

  setupServer({
    rows: { product_active: [{ prodcode: 'P00001', description: 'Widget', unit: 'ea' }] },
    rpcError: new Error('private RPC detail'),
  });
  await assert.rejects(
    () => productListDependencies().listProducts({ role: 'user', status: 'active', search: '' }),
    (error) => error.message === 'private RPC detail',
  );
  const page = await readFile(new URL('../app/erp/modules/product/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /formatMoney\(product\.currentPrice\)/);
});

test('Empty product results skip the price RPC and malformed batch rows fail closed', async () => {
  const empty = setupServer({ rows: { product_active: [] } });
  assert.deepEqual(await productListDependencies().listProducts({ role: 'user', status: 'active', search: '' }), []);
  assert.deepEqual(empty.rpcCalls, []);

  for (const rpcRows of [
    [{ prodcode: 'P00001', unitprice: '12.50' }, { prodcode: 'P00001', unitprice: '13.00' }],
    [{ prodcode: 'P99999', unitprice: '12.50' }],
    [{ prodcode: 'P00001', unitprice: '0' }],
  ]) {
    setupServer({
      rows: { product_active: [{ prodcode: 'P00001', description: 'Widget', unit: 'ea' }] },
      rpcRows,
    });
    await assert.rejects(
      () => productListDependencies().listProducts({ role: 'user', status: 'active', search: '' }),
      /Invalid current price result/,
    );
  }
});

test('Admin active reads use product_active; inactive and all use the authorized product table', async () => {
  const state = setupServer({ rows: {
    product_active: [{ prodcode: 'P00001', description: 'Widget', unit: 'ea', is_deleted: false, stamp: 'EDIT admin' }],
    product: [{ prodcode: 'P00002', description: 'Old widget', unit: 'pc', is_deleted: true, stamp: 'DELETE admin' }],
  } });
  const deps = productListDependencies();

  const active = await deps.listProducts({ role: 'admin', status: 'active', search: 'widget' });
  assert.equal(state.calls[0].table, 'product_active');
  assert.equal(state.calls[0].columns, 'prodcode,description,unit,is_deleted,stamp');
  assert.equal(active[0].status, 'active');
  assert.match(state.calls[0].or, /prodcode\.ilike\./);

  const inactive = await deps.listProducts({ role: 'admin', status: 'inactive', search: '' });
  assert.equal(state.calls[1].table, 'product');
  assert.deepEqual(state.calls[1].filters, [['eq', 'is_deleted', true]]);
  assert.equal(inactive[0].status, 'inactive');
  assert.equal(inactive[0].stamp, 'DELETE admin');

  await deps.listProducts({ role: 'superadmin', status: 'all', search: '' });
  assert.equal(state.calls[2].table, 'product');
  assert.deepEqual(state.calls[2].filters, []);
});

test('Missing server-only Supabase secret fails closed before product data access', async () => {
  setupServer();
  const previousSecret = process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_SECRET_KEY;
  try {
    const result = await loadProductList({}, productListDependencies());
    assert.equal(result.kind, 'unavailable');
    assert.equal(globalThis.__productListServer.adminArgs, undefined);
  } finally {
    if (previousSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousSecret;
  }
});

test('Data access errors fail closed and the Product page performs the same server-side authorization', async () => {
  setupServer({ error: true });
  await assert.rejects(
    () => productListDependencies().listProducts({ role: 'user', status: 'active', search: '' }),
    (error) => error.message === 'private database detail',
  );

  const page = await readFile(new URL('../app/erp/modules/product/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /loadProductList\(/);
  assert.match(page, /result\.kind === 'unauthenticated'.*redirect\('\/'\)/s);
  assert.match(page, /result\.kind === 'forbidden'.*notFound\(\)/s);
  assert.match(page, /isManager && <Th>Status<\/Th>/);
  assert.match(page, /isManager && <Th>Stamp<\/Th>/);
  assert.match(page, /rights\.includes\('add_product'\)/);
  assert.match(page, /rights\.includes\('edit_product'\)/);
  assert.match(page, /href="\/erp\/modules\/product\/new"/);
  assert.match(page, /\/edit/);
});

test('Admin and Superadmin receive Active / Inactive / All counts; Users get none', async () => {
  for (const role of ['admin', 'superadmin']) {
    const deps = listDeps(moduleAccess(role));
    const result = await loadProductList({ status: 'inactive' }, deps);
    assert.equal(result.kind, 'ok');
    assert.deepEqual(result.counts, { active: 2, inactive: 1, all: 3 });
    assert.equal(deps.countRequests.length, 1);
    const response = await handleProductListRequest(request('/api/product?status=all'), deps);
    assert.deepEqual((await response.json()).counts, { active: 2, inactive: 1, all: 3 });
  }
  const userDeps = listDeps(moduleAccess('user'));
  const userResult = await loadProductList({}, userDeps);
  assert.equal(userResult.counts, null);
  assert.equal(userDeps.countRequests.length, 0);
  const userResponse = await handleProductListRequest(request('/api/product'), userDeps);
  assert.equal('counts' in (await userResponse.json()), false);
});

test('Status count failures fail closed with a generic error', async () => {
  const deps = { ...listDeps(moduleAccess('admin')), countProducts: async () => { throw new Error('private count detail'); } };
  const response = await handleProductListRequest(request('/api/product'), deps);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /private count detail/);
});

test('Product status counts use exact head-only queries on the product table', async () => {
  const state = setupServer({ rows: { product: [
    { prodcode: 'P00001', is_deleted: false }, { prodcode: 'P00002', is_deleted: false }, { prodcode: 'P00003', is_deleted: true },
  ] } });
  const counts = await productListDependencies().countProducts('');
  assert.deepEqual(counts, { active: 2, inactive: 1, all: 3 });
  assert.equal(state.calls.length, 2);
  for (const call of state.calls) {
    assert.equal(call.table, 'product');
    assert.deepEqual(call.options, { count: 'exact', head: true });
    assert.equal(call.or, undefined);
  }
  assert.deepEqual(state.calls.map((call) => call.filters), [[['eq', 'is_deleted', false]], [['eq', 'is_deleted', true]]]);

  setupServer({ error: true });
  await assert.rejects(() => productListDependencies().countProducts(''), (error) => error.message === 'private database detail');
});

test('Product status counts follow the current search like the HR list', async () => {
  const state = setupServer({ rows: { product: [] } });
  await productListDependencies().countProducts('wid');
  assert.equal(state.calls.length, 2);
  for (const call of state.calls) assert.equal(call.or, productSearchFilter('wid'));

  const deps = listDeps(moduleAccess('admin'));
  const searchArgs = [];
  deps.countProducts = async (search) => { searchArgs.push(search); return { active: 1, inactive: 0, all: 1 }; };
  const result = await loadProductList({ search: '  wid ', status: 'all' }, deps);
  assert.equal(result.kind, 'ok');
  assert.deepEqual(searchArgs, ['wid']);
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

test('Product page shows status tabs with counts to managers only and drops the status select', async () => {
  const ui = ['EmptyState', 'LinkButton', 'Notice', 'PageHeader', 'RowActions', 'RowHeader', 'StatusBadge', 'Table', 'Td', 'Th', 'THead', 'Toolbar', 'formatMoney', 'rowClass'];
  const pageSource = (await readFile(new URL('../app/erp/modules/product/page.tsx', import.meta.url), 'utf8'))
    .replace("from '@/app/ui'", `from '${uri(ui.map((name) => `export function ${name}() {}`).join('\n'))}'`)
    .replace("from '@phosphor-icons/react/dist/ssr'", `from '${uri('export function Plus() {}')}'`)
    .replace("from 'next/link'", `from '${uri('export default function Link() {}')}'`)
    .replace("from 'next/navigation'", `from '${uri("export const redirect = (path) => { throw new Error('redirect:' + path); }; export const notFound = () => { throw new Error('not-found'); };")}'`)
    .replace("from '@/lib/product-list-server'", `from '${uri('export const productListDependencies = () => ({});')}'`)
    .replace("from '@/lib/product-list'", `from '${uri('export const loadProductList = async () => globalThis.__productPageResult;')}'`)
    .replace("from './product-status-action'", `from '${uri('export const ProductStatusAction = () => null;')}'`)
    .replace("from '../../erp-shell'", `from '${uri('export const ErpShell = () => null;')}'`)
    .replace("from '../../status-tabs'", `from '${uri('export const StatusTabs = () => null;')}'`)
    .replace("from '../../live-search'", `from '${uri('export const LiveSearch = () => null;')}'`);
  const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = Symbol.for("react.fragment");');
  const pageModule = await import(uri(compile(pageSource, true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));

  globalThis.__productPageResult = {
    kind: 'ok', access: { role: 'user', modules: [], rights: [] }, filters: { search: '', status: 'active' }, products: [], counts: null,
  };
  const userPage = await pageModule.default({ searchParams: Promise.resolve({}) });
  assert.equal(findElements(userPage, (node) => node.type?.name === 'StatusTabs').length, 0);
  assert.equal(findElements(userPage, (node) => node.type === 'select').length, 0);

  globalThis.__productPageResult = {
    kind: 'ok', access: { role: 'superadmin', modules: [], rights: [] }, filters: { search: 'wid', status: 'all' }, products: [],
    counts: { active: 2, inactive: 1, all: 3 },
  };
  const managerPage = await pageModule.default({ searchParams: Promise.resolve({ status: 'all', q: 'wid' }) });
  const tabs = findElements(managerPage, (node) => node.type?.name === 'StatusTabs');
  assert.equal(tabs.length, 1);
  assert.deepEqual(tabs[0].props.counts, { active: 2, inactive: 1, all: 3 });
  assert.equal(tabs[0].props.current, 'all');
  assert.equal(tabs[0].props.search, 'wid');
  assert.equal(tabs[0].props.basePath, '/erp/modules/product');
  assert.equal(findElements(managerPage, (node) => node.type === 'select').length, 0);
  // Search as you type (guide Fig. 9, callout 2): no Search/Clear buttons; the status tab is kept.
  const search = findElements(managerPage, (node) => node.type?.name === 'LiveSearch');
  assert.equal(search.length, 1);
  assert.equal(search[0].props.initialValue, 'wid');
  assert.equal(search[0].props.action, '/erp/modules/product');
  assert.deepEqual(search[0].props.hiddenFields, { status: 'all' });
  assert.equal(findElements(managerPage, (node) => node.type === 'button').length, 0);
  assert.deepEqual(findElements(userPage, (node) => node.type?.name === 'LiveSearch')[0].props.hiddenFields, {});
});

test('Product list headers use the guide wording (Fig. 11)', async () => {
  const page = await readFile(new URL('../app/erp/modules/product/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /<Th>Product Code<\/Th>/);
  assert.match(page, /<Th numeric>Current Price<\/Th>/);
});

test('Status tabs component links Active / Inactive / All with counts and keeps the search', async () => {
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
  const tree = StatusTabs({ basePath: '/erp/modules/product', label: 'Product status', current: 'inactive', counts: { active: 2, inactive: 1, all: 3 }, search: 'wid' });
  const links = findElements(tree, (node) => node.type?.name === 'Link');
  assert.deepEqual(links.map((link) => link.props.href), [
    '/erp/modules/product?status=active&q=wid', '/erp/modules/product?status=inactive&q=wid', '/erp/modules/product?status=all&q=wid',
  ]);
  assert.deepEqual(links.map((link) => link.props.children.join('')), ['Active (2)', 'Inactive (1)', 'All (3)']);
  assert.deepEqual(links.map((link) => link.props['aria-current']), [undefined, 'page', undefined]);
});
