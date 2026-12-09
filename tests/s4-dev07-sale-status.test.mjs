import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const salesSource = (await readFile(new URL('../lib/sales.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`);
const salesModule = uri(compile(salesSource));
const { handleSaleStatusRequest } = await import(salesModule);
const actor = (role = 'user', rights = ['delete_sale'], modules = ['sales']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role,
  modules: modules.map((code) => ({ code })), rights, unavailable: false,
});
const request = (body, origin = 'https://hope.example.test') => new Request('https://hope.example.test/api/sales/TR000001/status', {
  method: 'PATCH', headers: { origin, 'content-type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
const deps = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  updateSaleStatus: async () => true,
  ...overrides,
});

test('Sale status change requires the Sales module and delete_sale right', async () => {
  let writes = 0;
  for (const deniedActor of [null, actor('user', []), actor('admin', ['delete_sale'], ['customer'])]) {
    const response = await handleSaleStatusRequest(request({ isDeleted: true }), 'TR000001', deps({
      getActor: async () => deniedActor,
      updateSaleStatus: async () => { writes += 1; return true; },
    }));
    assert.ok([401, 403].includes(response.status));
  }
  assert.equal(writes, 0);
  let changed;
  const response = await handleSaleStatusRequest(request({ isDeleted: true }), 'tr000001', deps({
    updateSaleStatus: async (...args) => { changed = args; return true; },
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(changed, ['TR000001', true]);
});

test('Restore is manager-only; malformed status, bad origin and invalid transaction keys do not write', async () => {
  let writes = 0;
  for (const role of ['admin', 'superadmin']) {
    assert.equal((await handleSaleStatusRequest(request({ isDeleted: false }), 'TR000001', deps({
      getActor: async () => actor(role, []), updateSaleStatus: async () => { writes += 1; return true; },
    }))).status, 200);
  }
  assert.equal((await handleSaleStatusRequest(request({ isDeleted: false }), 'TR000001', deps({
    getActor: async () => actor('user', ['delete_sale']), updateSaleStatus: async () => { writes += 1; return true; },
  }))).status, 403);
  assert.equal((await handleSaleStatusRequest(request({ isDeleted: true }, 'https://attacker.test'), 'TR000001', deps())).status, 403);
  for (const body of [{}, { isDeleted: 'true' }, { isDeleted: true, stamp: 'forged' }]) {
    assert.equal((await handleSaleStatusRequest(request(body), 'TR000001', deps({
      updateSaleStatus: async () => { writes += 1; return true; },
    }))).status, 400);
  }
  assert.equal((await handleSaleStatusRequest(request({ isDeleted: true }), 'bad', deps())).status, 404);
  assert.equal(writes, 2);
});

test('Active Details or Payments block deletion with a safe conflict; restore requires an active Customer', async () => {
  const blocked = await handleSaleStatusRequest(request({ isDeleted: true }), 'TR000001', deps({
    updateSaleStatus: async () => { throw { code: 'P0001', message: 'Cannot delete sales row: 3 active related record(s) still exist.' }; },
  }));
  assert.equal(blocked.status, 409);
  assert.deepEqual(await blocked.json(), {
    code: 'ACTIVE_DEPENDENTS',
    message: 'This Sale has active Detail lines or Payments and cannot be deactivated.',
  });
  const inactiveCustomer = await handleSaleStatusRequest(request({ isDeleted: false }), 'TR000001', deps({
    getActor: async () => actor('admin', []),
    updateSaleStatus: async () => { throw { code: '23514', message: 'active_parent_required' }; },
  }));
  assert.equal(inactiveCustomer.status, 409);
  assert.match((await inactiveCustomer.json()).error, /Restore the active Customer/);
});

test('Sales adapter changes only is_deleted and compares the previous state', async () => {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    access: { ...actor('admin', ['delete_sale']), unavailable: false },
    calls: [],
  };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4SaleStatus.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({ from(table) {
    const call = { table, filters: [] };
    return {
      update(values) { call.values = values; return this; },
      eq(column, value) { call.filters.push([column, value]); return this; },
      select(columns) { call.columns = columns; return this; },
      async maybeSingle() { globalThis.__s4SaleStatus.calls.push(call); return { data: { transno: 'TR000001' }, error: null }; },
    };
  } });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/sales-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replaceAll("from '@/lib/sales'", `from '${salesModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__s4SaleStatus = state;
  const { salesDependencies } = await import(uri(compile(serverSource)));
  const deps = salesDependencies();
  assert.equal(await deps.updateSaleStatus('TR000001', true), true);
  state.access = { ...actor('admin', []), unavailable: false };
  assert.equal(await deps.updateSaleStatus('TR000001', false), true);
  assert.deepEqual(state.calls, [
    { table: 'sales', values: { is_deleted: true }, filters: [['transno', 'TR000001'], ['is_deleted', false]], columns: 'transno' },
    { table: 'sales', values: { is_deleted: false }, filters: [['transno', 'TR000001'], ['is_deleted', true]], columns: 'transno' },
  ]);
});

test('Sales list exposes Delete by right and Restore only for managers', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const action = await readFile(new URL('../app/erp/modules/sales/sale-status-action.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../app/api/sales/[transactionNo]/status/route.ts', import.meta.url), 'utf8');
  assert.match(page, /canDeleteSale = rights\.includes\('delete_sale'\)/);
  assert.match(page, /canRestore={isManager}/);
  assert.match(page, /<SaleStatusAction/);
  assert.match(action, /\/api\/sales\/.*\/status/);
  assert.match(route, /handleSaleStatusRequest/);
});

test('Sale Delete/Restore sits in the one trailing Actions column and is labelled Delete (Fig. 9 callout 6)', async () => {
  const page = await readFile(new URL('../app/erp/modules/sales/page.tsx', import.meta.url), 'utf8');
  const action = await readFile(new URL('../app/erp/modules/sales/sale-status-action.tsx', import.meta.url), 'utf8');
  const headers = [...page.matchAll(/<Th(?: numeric)?>([^<]+)<\/Th>/g)].map((m) => m[1]);
  assert.deepEqual(headers, ['Transaction No.', 'Sales Date', 'Customer', 'Employee', 'Total', 'Status', 'Stamp', 'Actions']);
  assert.match(page, /hasRowActions = canOpenDetails \|\| canManagePayments \|\| canEditSale \|\| canChangeSaleStatus/);
  const cell = page.match(/\{hasRowActions && <Td[^>]*>([\s\S]+?)<\/Td>\}/)[1];
  const order = ["'Details' : 'Add Details'", 'Payments', 'Edit', '<SaleStatusAction'].map((needle) => cell.indexOf(needle));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), 'Details, Payments, Edit, Delete/Restore in one cell');
  assert.match(action, /isDeleted \? 'Restore' : 'Delete'/);
  assert.doesNotMatch(action, /Soft delete|deactivate/);
  assert.match(action, /new URLSearchParams\(window\.location\.search\)/, 'search and status tab survive a delete/restore');
});
