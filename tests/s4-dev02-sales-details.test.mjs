import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originSource = compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8'));
const originModule = uri(originSource);
const priceSource = (await readFile(new URL('../lib/price-history.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`);
const priceModule = uri(compile(priceSource));
const detailsSource = (await readFile(new URL('../lib/sales-details.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`);
const detailsModule = await import(uri(compile(detailsSource)));
const {
  handleCreateSalesDetailRequest,
  handleListSalesDetailsRequest,
  handleSalesDetailStatusRequest,
  handleUpdateSalesDetailRequest,
  loadSalesDetailPage,
  normalizeSaleQuantity,
} = detailsModule;

const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'user', rights = ['view_sale_detail', 'add_sale_detail', 'edit_sale_detail', 'delete_sale_detail'], modules = ['sales']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role, modules: modules.map((code) => ({ code })), rights, unavailable: false,
});
const sale = { transactionNo: 'TR000001', salesDate: '2026-01-20', customerNo: 'C0001', customerName: null,
  employeeNo: '00005', employeeName: null, totalAmount: '15.63', unpricedLineCount: 0, recordStatus: 'active' };
const request = (body, url = 'https://hope.example.test/api/sales/TR000001/details', origin = 'https://hope.example.test') => new Request(url, {
  method: body === undefined ? 'GET' : 'POST',
  headers: { origin, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
  ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
});
const deps = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  getSale: async () => sale,
  listDetails: async () => [],
  listProductsAsOf: async () => [{ productCode: 'PR0001', description: 'Printer', unit: 'ea', unitPrice: '12.50' }],
  getDetailForEdit: async () => ({ productCode: 'PR0001', description: 'Printer', quantity: '1.25', unitPrice: '12.50', lineTotal: '15.63', recordStatus: 'active' }),
  isSaleActive: async () => true,
  isProductActive: async () => true,
  getPriceAsOf: async () => '12.50',
  createDetail: async () => {},
  updateDetail: async () => true,
  updateDetailStatus: async () => true,
  ...overrides,
});

test('quantity validation normalizes to the database scale and rejects nonpositive or oversized values', () => {
  assert.equal(normalizeSaleQuantity('0001.2'), '1.20');
  assert.equal(normalizeSaleQuantity('0.01'), '0.01');
  for (const value of ['0', '0.00', '-1', '1.234', '1e2', '100000000.00', 1]) {
    assert.equal(normalizeSaleQuantity(value), null, String(value));
  }
});

test('line creation accepts only Product and Quantity and rejects missing effective prices', async () => {
  const writes = [];
  const valid = await handleCreateSalesDetailRequest(request({ productCode: 'pr0001', quantity: '1.25' }), 'tr000001', deps({
    createDetail: async (...args) => writes.push(args),
  }));
  assert.equal(valid.status, 201);
  assert.deepEqual(writes, [['TR000001', { productCode: 'PR0001', quantity: '1.25' }]]);

  for (const body of [
    { productCode: 'PR0001', quantity: '0' },
    { productCode: 'PR0001', quantity: '1', unitPrice: '0.01' },
  ]) {
    assert.equal((await handleCreateSalesDetailRequest(request(body), 'TR000001', deps({
      createDetail: async () => writes.push('unexpected'),
    }))).status, 400);
  }
  const unpriced = await handleCreateSalesDetailRequest(request({ productCode: 'PR0001', quantity: '1' }), 'TR000001', deps({
    getPriceAsOf: async () => null,
    createDetail: async () => writes.push('unexpected'),
  }));
  assert.equal(unpriced.status, 409);
  assert.equal((await unpriced.json()).code, 'NO_EFFECTIVE_PRICE');
  assert.equal(writes.length, 1);

  const priceChangedDuringWrite = await handleCreateSalesDetailRequest(
    request({ productCode: 'PR0001', quantity: '1' }), 'TR000001', deps({
      createDetail: async () => { throw { code: '23514', message: 'sale_detail_price_not_available' }; },
    }),
  );
  assert.equal(priceChangedDuringWrite.status, 409);
  assert.equal((await priceChangedDuringWrite.json()).code, 'NO_EFFECTIVE_PRICE');
});

test('create and edit enforce module/right checks, origin checks and active records', async () => {
  let writes = 0;
  const invalidActors = [null, actor('user', ['add_sale_detail'], ['customer']), actor('user', [])];
  for (const deniedActor of invalidActors) {
    const denied = await handleCreateSalesDetailRequest(request({ productCode: 'PR0001', quantity: '1' }), 'TR000001', deps({
      getActor: async () => deniedActor,
      createDetail: async () => { writes += 1; },
    }));
    assert.ok([401, 403].includes(denied.status));
  }
  assert.equal((await handleCreateSalesDetailRequest(request({ productCode: 'PR0001', quantity: '1' }, undefined, 'https://attacker.test'), 'TR000001', deps())).status, 403);
  assert.equal((await handleCreateSalesDetailRequest(request('{'), 'TR000001', deps())).status, 400);
  assert.equal((await handleCreateSalesDetailRequest(request({ productCode: 'PR0001', quantity: '1' }), 'TR000001', deps({
    isProductActive: async () => false,
  }))).status, 404);
  assert.equal((await handleCreateSalesDetailRequest(request({ productCode: 'PR0001', quantity: '1' }), 'TR000001', deps({
    isSaleActive: async () => false,
  }))).status, 404);

  const updated = [];
  const update = await handleUpdateSalesDetailRequest(
    new Request('https://hope.example.test/api/sales/TR000001/details/PR0001', {
      method: 'PATCH', headers: { origin: 'https://hope.example.test', 'content-type': 'application/json' },
      body: JSON.stringify({ productCode: 'PR0002', quantity: '2' }),
    }),
    'tr000001', 'pr0001', deps({ updateDetail: async (...args) => { updated.push(args); return true; } }),
  );
  assert.equal(update.status, 200);
  assert.deepEqual(updated, [['TR000001', 'PR0001', { productCode: 'PR0002', quantity: '2.00' }, 'user']]);

  const quantityEdit = await handleUpdateSalesDetailRequest(
    request({ productCode: 'PR0001', quantity: '3' }), 'TR000001', 'PR0001', deps({
      getPriceAsOf: async () => null,
      updateDetail: async () => true,
    }),
  );
  assert.equal(quantityEdit.status, 200);

  const unpricedProductChange = await handleUpdateSalesDetailRequest(
    request({ productCode: 'PR0002', quantity: '2' }), 'TR000001', 'PR0001', deps({
      getPriceAsOf: async () => null,
      updateDetail: async () => { throw new Error('must not write without an effective price'); },
    }),
  );
  assert.equal(unpricedProductChange.status, 409);
  assert.equal((await unpricedProductChange.json()).code, 'NO_EFFECTIVE_PRICE');
  assert.equal((await handleUpdateSalesDetailRequest(
    new Request('https://hope.example.test/api/sales/TR000001/details/PR0001', {
      method: 'PATCH', headers: { origin: 'https://hope.example.test', 'content-type': 'application/json' },
      body: JSON.stringify({ productCode: 'PR0002', quantity: '2' }),
    }), 'TR000001', 'PR0001', deps({ getActor: async () => actor('user', ['view_sale_detail']) }),
  )).status, 403);
  assert.equal(writes, 0);
});

test('list permission is independent and add-only access never fetches existing lines', async () => {
  let listed = 0;
  const addOnly = deps({
    getActor: async () => actor('user', ['add_sale_detail']),
    listDetails: async () => { listed += 1; return []; },
  });
  const result = await loadSalesDetailPage('TR000001', addOnly);
  assert.equal(result.kind, 'ok');
  assert.equal(result.data.details.length, 0);
  assert.equal(result.data.products.length, 1);
  assert.equal(listed, 0);
  assert.equal((await handleListSalesDetailsRequest(request(), 'TR000001', addOnly)).status, 403);
});

test('delete requires delete_sale_detail; restoration is manager-only and preserves or resolves price snapshots', async () => {
  const statusRequest = (isDeleted) => new Request('https://hope.example.test/api/sales/TR000001/details/PR0001/status', {
    method: 'PATCH', headers: { origin: 'https://hope.example.test', 'content-type': 'application/json' },
    body: JSON.stringify({ isDeleted }),
  });
  const transitions = [];
  assert.equal((await handleSalesDetailStatusRequest(statusRequest(true), 'TR000001', 'PR0001', deps({
    getActor: async () => actor('user', ['view_sale_detail']),
  }))).status, 403);
  const deleted = await handleSalesDetailStatusRequest(statusRequest(true), 'TR000001', 'PR0001', deps({
    updateDetailStatus: async (...args) => { transitions.push(args); return true; },
  }));
  assert.equal(deleted.status, 200);
  assert.deepEqual(transitions, [['TR000001', 'PR0001', true]]);

  assert.equal((await handleSalesDetailStatusRequest(statusRequest(false), 'TR000001', 'PR0001', deps({
    getActor: async () => actor('user', ['delete_sale_detail']),
  }))).status, 403);
  const restoredSnapshot = await handleSalesDetailStatusRequest(statusRequest(false), 'TR000001', 'PR0001', deps({
    getActor: async () => actor('admin', []), getPriceAsOf: async () => null,
    updateDetailStatus: async (...args) => { transitions.push(args); return true; },
  }));
  assert.equal(restoredSnapshot.status, 200);
  assert.deepEqual(transitions[1], ['TR000001', 'PR0001', false]);

  const legacyUnpricedRestore = await handleSalesDetailStatusRequest(statusRequest(false), 'TR000001', 'PR0001', deps({
    getActor: async () => actor('admin', []), getPriceAsOf: async () => null,
    updateDetailStatus: async () => { throw { code: '23514', message: 'sale_detail_price_not_available' }; },
  }));
  assert.equal(legacyUnpricedRestore.status, 409);
  assert.equal((await legacyUnpricedRestore.json()).code, 'NO_EFFECTIVE_PRICE');

  const restored = await handleSalesDetailStatusRequest(statusRequest(false), 'TR000001', 'PR0001', deps({
    getActor: async () => actor('admin', []),
    updateDetailStatus: async (...args) => { transitions.push(args); return true; },
  }));
  assert.equal(restored.status, 200);
  assert.deepEqual(transitions[1], ['TR000001', 'PR0001', false]);
});

async function mockSalesDetailServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    calls: [],
    access: actor('user', ['view_sale_detail', 'add_sale_detail', 'edit_sale_detail', 'delete_sale_detail']),
    rows: {
      sales_active: [{ transno: 'TR000001', salesdate: '2026-01-20', custno: 'C0001', empno: '00005' }],
      sales: [{ transno: 'TR000001', salesdate: '2026-01-20', custno: 'C0001', empno: '00005', is_deleted: false, stamp: 'EDIT system' }],
      sales_totals: [{ transno: 'TR000001', total_amount: '15.63', unpriced_line_count: 0 }],
      salesdetail_active: [{ transno: 'TR000001', prodcode: 'PR0001', quantity: '1.25' }],
      salesdetail: [{ transno: 'TR000001', prodcode: 'PR0001', quantity: '1.25', is_deleted: false, stamp: 'ADD system' }],
      product_active: [{ prodcode: 'PR0001', description: 'Printer', unit: 'ea' }, { prodcode: 'PR0002', description: 'Paper', unit: 'pkg' }],
      product: [{ prodcode: 'PR0001', description: 'Printer', unit: 'ea' }, { prodcode: 'PR0002', description: 'Paper', unit: 'pkg' }],
      v_saleline: [{ transno: 'TR000001', prodcode: 'PR0001', unitprice: '12.50', linetotal: '15.63' }],
    },
  };
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        select(columns) { call.columns = columns; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        in(column, values) { call.filters.push([column, 'in', values]); return this; },
        is(column, value) { call.filters.push([column, 'is', value]); return this; },
        order(column, options) { call.order = [...(call.order ?? []), [column, options]]; return this; },
        insert(values) { call.action = 'insert'; call.values = values; return this; },
        update(values) { call.action = 'update'; call.values = values; return this; },
        async maybeSingle() {
          globalThis.__s4SalesDetailServer.calls.push(call);
          const rows = globalThis.__s4SalesDetailServer.rows[table] ?? [];
          return { data: rows[0] ?? null, error: null };
        },
        then(resolve, reject) {
          globalThis.__s4SalesDetailServer.calls.push(call);
          const result = call.action ? { data: {}, error: null } : { data: globalThis.__s4SalesDetailServer.rows[table] ?? [], error: null };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return query;
    },
    async rpc(name, args) {
      globalThis.__s4SalesDetailServer.calls.push({ rpc: name, args });
      if (name === 'product_prices_as_of') return { data: [{ prodcode: 'PR0001', unitprice: '12.50' }], error: null };
      if (name === 'product_price_as_of') return { data: '12.50', error: null };
      return { data: null, error: null };
    },
  });`);
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4SalesDetailServer.access;');
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/sales-details-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`)
    .replace("from '@/lib/price-history'", `from '${priceModule}'`);
  globalThis.__s4SalesDetailServer = state;
  const { salesDetailDependencies } = await import(uri(compile(serverSource)));
  return { state, dependencies: salesDetailDependencies() };
}

test('Supabase adapter selects role-safe rows, derives prices by sale date and writes only Product/Quantity', async () => {
  const { state, dependencies } = await mockSalesDetailServer();
  const saleRow = await dependencies.getSale('TR000001', 'user');
  assert.equal(saleRow.totalAmount, '15.63');
  const details = await dependencies.listDetails('TR000001', 'user');
  assert.deepEqual(details[0], {
    productCode: 'PR0001', description: 'Printer', quantity: '1.25', unitPrice: '12.50', lineTotal: '15.63',
  });
  assert.equal((await dependencies.getDetailForEdit('TR000001', 'PR0001', 'user')).quantity, '1.25');
  const products = await dependencies.listProductsAsOf('2026-01-20');
  assert.deepEqual(products.map(({ productCode, unitPrice }) => [productCode, unitPrice]), [['PR0001', '12.50']]);
  assert.equal(await dependencies.getPriceAsOf('PR0001', '2026-01-20'), '12.50');
  await dependencies.createDetail('TR000001', { productCode: 'PR0001', quantity: '1.25' });
  const insert = state.calls.find((call) => call.table === 'salesdetail' && call.action === 'insert');
  assert.deepEqual(insert.values, { transno: 'TR000001', prodcode: 'PR0001', quantity: '1.25' });
  assert.equal(await dependencies.updateDetail('TR000001', 'PR0001', { productCode: 'PR0002', quantity: '2.00' }, 'user'), true);
  const update = state.calls.find((call) => call.table === 'salesdetail' && call.action === 'update');
  assert.deepEqual(update.values, { prodcode: 'PR0002', quantity: '2.00' });
  assert.deepEqual(update.filters, [['transno', 'TR000001'], ['prodcode', 'PR0001'], ['is_deleted', false]]);
  assert.equal(await dependencies.updateDetailStatus('TR000001', 'PR0001', true), true);
  const statusUpdate = state.calls.filter((call) => call.table === 'salesdetail' && call.action === 'update')[1];
  assert.deepEqual(statusUpdate.values, { is_deleted: true });
  assert.deepEqual(statusUpdate.filters, [['transno', 'TR000001'], ['prodcode', 'PR0001'], ['is_deleted', false]]);
  assert.ok(state.calls.some((call) => call.rpc === 'product_prices_as_of' && call.args.p_as_of === '2026-01-20'));
  assert.ok(state.calls.some((call) => call.rpc === 'product_price_as_of' && call.args.p_as_of === '2026-01-20'));

  state.access = actor('admin', ['view_sale_detail']);
  const adminRows = await dependencies.listDetails('TR000001', 'admin');
  assert.equal(adminRows[0].recordStatus, 'active');
  assert.ok(state.calls.some((call) => call.table === 'salesdetail' && /is_deleted/.test(call.columns)));
});

test('Sales list provides a role-checked path to Sale Detail', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const detailsPage = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/details/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /canViewDetails = rights\.includes\('view_sale_detail'\)/);
  assert.match(page, /canAddDetails = rights\.includes\('add_sale_detail'\)/);
  assert.match(page, /\/erp\/modules\/sales\/\$\{encodeURIComponent\(sale\.transactionNo\)\}\/details/);
  assert.match(detailsPage, /loadSalesDetailPage/);
  assert.match(detailsPage, /sale\.totalAmount/);
  assert.match(detailsPage, /detail\.lineTotal/);
});

test('Sale Details header resolves customer and employee names from role-appropriate tables', async () => {
  const { state, dependencies } = await mockSalesDetailServer();
  state.rows.customer_active = [{ custname: 'Acme Trading' }];
  state.rows.employee_active = [{ firstname: 'Maria', lastname: 'Santos' }];
  state.rows.customer = [{ custname: 'Acme (all)' }];
  state.rows.employee = [{ firstname: 'Juan', lastname: 'Reyes' }];
  const userSale = await dependencies.getSale('TR000001', 'user');
  assert.equal(userSale.customerName, 'Acme Trading');
  assert.equal(userSale.employeeName, 'Maria Santos');
  assert.ok(state.calls.some((call) => call.table === 'customer_active' && call.filters.some(([c, v]) => c === 'custno' && v === 'C0001')));
  assert.equal(state.calls.some((call) => call.table === 'customer' || call.table === 'employee'), false, 'Users never read full tables');
  state.access = actor('admin', ['view_sale_detail']);
  const adminSale = await dependencies.getSale('TR000001', 'admin');
  assert.equal(adminSale.customerName, 'Acme (all)');
  assert.equal(adminSale.employeeName, 'Juan Reyes');
});

test('Sale Details status tabs: managers get counts and a filter, Users stay on active lines', async () => {
  const lines = [
    { productCode: 'PR0001', description: 'A', quantity: '1', unitPrice: '1.00', lineTotal: '1.00', recordStatus: 'active' },
    { productCode: 'PR0002', description: 'B', quantity: '1', unitPrice: '1.00', lineTotal: '1.00', recordStatus: 'inactive' },
    { productCode: 'PR0003', description: 'C', quantity: '1', unitPrice: '1.00', lineTotal: '1.00', recordStatus: 'active' },
  ];
  const admin = (status) => loadSalesDetailPage('TR000001', deps({
    getActor: async () => actor('admin', ['view_sale_detail']), listDetails: async () => lines,
  }), { status });
  const all = await admin(undefined);
  assert.equal(all.data.status, 'all');
  assert.deepEqual(all.data.counts, { active: 2, inactive: 1, all: 3 });
  assert.equal(all.data.details.length, 3);
  assert.deepEqual((await admin('inactive')).data.details.map((d) => d.productCode), ['PR0002']);
  assert.deepEqual((await admin('active')).data.details.map((d) => d.productCode), ['PR0001', 'PR0003']);
  assert.equal((await admin('bogus')).data.status, 'all');
  const user = await loadSalesDetailPage('TR000001', deps({ listDetails: async () => lines }), { status: 'inactive' });
  assert.equal(user.data.status, 'active');
  assert.equal(user.data.counts, undefined);
  assert.equal(user.data.details.some((d) => d.recordStatus === 'inactive'), false);

  const page = await readFile(new URL('../app/erp/modules/sales/[transactionNo]/details/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /canView && manager && counts && \(\s*<RecordStatusTabs basePath=\{basePath\} current=\{status\} counts=\{counts\}/);
  assert.match(page, /loadSalesDetailPage\(transactionNo, salesDetailDependencies\(\), \{ status: query\.status \}\)/);
  assert.match(page, /sale\.customerName/);
  assert.match(page, /sale\.employeeName/);
  assert.match(page, /money\(detail\.lineTotal\)/);
  const action = await readFile(new URL('../app/erp/modules/sales/sale-detail-status-action.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(action, /[Ss]oft[ -]delete/);
  assert.match(action, /'Restore' : 'Delete'/);
});

test('Sales list keeps one trailing Actions column holding Details and Edit', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const headers = [...page.matchAll(/<Th(?: numeric)?>([^<]+)<\/Th>/g)].map((m) => m[1]);
  assert.deepEqual(headers.slice(-3), ['Status', 'Stamp', 'Actions']);
  assert.doesNotMatch(page, />Sale Detail<\/Th>|>Edit<\/Th>/);
  const actions = page.match(/\{hasRowActions && <Td[^>]*>([\s\S]+?)<\/Td>\}/)[1];
  assert.match(actions, /'Details' : 'Add Details'/);
  assert.match(actions, /canEditSale && sale\.recordStatus !== 'inactive'/);
});

test('Add Sale Detail form clears the product and quantity after a line is added', async () => {
  const form = await readFile(new URL('../app/erp/modules/sales/sale-detail-form.tsx', import.meta.url), 'utf8');
  const success = form.slice(form.indexOf('if (!response.ok)'), form.indexOf('} catch {'));
  assert.match(success, /if \(mode === 'add'\) \{\s*(\/\/[^\n]*\n\s*)?setProductCode\(''\);\s*setQuantity\('1'\);\s*\}/);
  assert.ok(success.indexOf("setProductCode('')") > success.indexOf('return;'), 'reset only after a successful save');
  assert.match(success, /router\.refresh\(\)/);
});
