import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const source = compile((await readFile(new URL('../lib/employee-mutations.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const { handleEmployeeStatusRequest } = await import(uri(source));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'user', rights = ['delete_employee']) => ({
  userId: '11111111-1111-4111-8111-111111111111', role,
  modules: [{ code: 'human_resources' }], rights,
});
const request = (body, origin = 'https://hope.example.test') => new Request('https://hope.example.test/api/employee/E-004/status', {
  method: 'PATCH',
  headers: { origin, 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const dependencies = (overrides = {}) => ({
  appOrigin: 'https://hope.example.test',
  getActor: async () => actor(),
  updateEmployeeStatus: async () => true,
  ...overrides,
});

test('Soft deletion requires delete_employee and preserves the employee identity', async () => {
  let transition;
  const response = await handleEmployeeStatusRequest(request({ isDeleted: true }), 'e-004',
    dependencies({ updateEmployeeStatus: async (...args) => { transition = args; return true; } }));
  assert.equal(response.status, 200);
  assert.deepEqual(transition, ['E-004', true]);

  let writes = 0;
  const denied = await handleEmployeeStatusRequest(request({ isDeleted: true }), 'E-004',
    dependencies({ getActor: async () => actor('user', ['edit_employee']), updateEmployeeStatus: async () => { writes += 1; return true; } }));
  assert.equal(denied.status, 403);
  assert.equal(writes, 0);
});

test('Only Admin and Superadmin may restore, and restoration does not require a separate right', async () => {
  for (const role of ['admin', 'superadmin']) {
    let writes = 0;
    const response = await handleEmployeeStatusRequest(request({ isDeleted: false }), 'E-004',
      dependencies({ getActor: async () => actor(role, []), updateEmployeeStatus: async () => { writes += 1; return true; } }));
    assert.equal(response.status, 200);
    assert.equal(writes, 1);
  }

  let writes = 0;
  const denied = await handleEmployeeStatusRequest(request({ isDeleted: false }), 'E-004',
    dependencies({ updateEmployeeStatus: async () => { writes += 1; return true; } }));
  assert.equal(denied.status, 403);
  assert.equal(writes, 0);
});

test('Malformed, cross-origin, missing-module, and stale status requests fail safely', async () => {
  let writes = 0;
  const deps = dependencies({ updateEmployeeStatus: async () => { writes += 1; return false; } });
  assert.equal((await handleEmployeeStatusRequest(request({ isDeleted: true }, 'https://attacker.example'), 'E-004', deps)).status, 403);
  assert.equal((await handleEmployeeStatusRequest(request({ isDeleted: 'true' }), 'E-004', deps)).status, 400);
  assert.equal((await handleEmployeeStatusRequest(request({ isDeleted: true, empno: 'E-005' }), 'E-004', deps)).status, 400);
  assert.equal((await handleEmployeeStatusRequest(request({ isDeleted: true }), 'bad!', deps)).status, 404);
  assert.equal((await handleEmployeeStatusRequest(request({ isDeleted: true }), 'E-004',
    dependencies({ getActor: async () => ({ ...actor(), modules: [] }) }))).status, 403);
  assert.equal((await handleEmployeeStatusRequest(request({ isDeleted: true }), 'E-004', deps)).status, 404);
  assert.equal(writes, 1);
});

test('Active Job History or Sales prevent deactivation without leaking database details', async () => {
  const response = await handleEmployeeStatusRequest(request({ isDeleted: true }), 'E-004', dependencies({
    updateEmployeeStatus: async () => { throw {
      code: 'P0001', message: 'Cannot delete employee row: 2 active related record(s) still exist.', detail: 'private data',
    }; },
  }));
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), {
    code: 'ACTIVE_DEPENDENTS',
    message: 'This employee has active Job History or Sales records and cannot be deactivated.',
  });
});

async function mockServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { calls: [], access: actor('admin', []), result: { data: { empno: 'E-004' }, error: null } };
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__employeeStatusServer.access;');
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({
    from(table) {
      const call = { table, filters: [] };
      const query = {
        update(values) { call.update = values; return this; },
        eq(column, value) { call.filters.push([column, value]); return this; },
        select(columns) { call.columns = columns; return this; },
        async maybeSingle() { globalThis.__employeeStatusServer.calls.push(call); return globalThis.__employeeStatusServer.result; },
      };
      return query;
    },
  });`);
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/employee-mutations-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__employeeStatusServer = state;
  const { employeeMutationDependencies } = await import(uri(compile(serverSource)));
  return { state, deps: employeeMutationDependencies() };
}

test('Status adapter writes only is_deleted and compares the prior state', async () => {
  const { state, deps } = await mockServer();
  assert.equal(await deps.updateEmployeeStatus('E-004', true), true);
  assert.deepEqual(state.calls[0], {
    table: 'employee', update: { is_deleted: true },
    filters: [['empno', 'E-004'], ['is_deleted', false]], columns: 'empno',
  });
  state.result = { data: null, error: null };
  assert.equal(await deps.updateEmployeeStatus('E-004', false), false);
  assert.deepEqual(state.calls[1].filters, [['empno', 'E-004'], ['is_deleted', true]]);
});

test('Employee page and status action expose only authorized transitions and preserve success feedback', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  const action = await readFile(new URL('../app/erp/modules/human-resources/employee-status-action.tsx', import.meta.url), 'utf8');
  assert.match(page, /canDeleteEmployee = rights\.includes\('delete_employee'\)/);
  assert.match(page, /canRestoreEmployee = isManager/);
  assert.match(page, /params\.notice === 'deleted' \? 'moved to Inactive'/);
  assert.match(page, /params\.notice === 'restored' \? 'restored'/);
  assert.match(page, /Employee \{notice\} successfully\./);
  assert.match(action, /isDeleted \? !canRestore : !canDelete/);
  assert.match(action, /separation date, and history is retained/);
});

test('Employee row action says Delete (guide Fig. 9 callout 6, prototype History/Edit/Delete), not Soft delete', async () => {
  const action = await readFile(new URL('../app/erp/modules/human-resources/employee-status-action.tsx', import.meta.url), 'utf8');
  assert.match(action, /isDeleted \? 'Restore' : 'Delete'/);
  assert.doesNotMatch(action, /Soft delete'/);
});
