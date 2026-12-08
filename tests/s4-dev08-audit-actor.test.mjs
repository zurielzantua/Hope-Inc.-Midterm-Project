import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;

const SESSION_USER = '3b0c6a3e-1f2d-4c5b-9a8e-7d6c5b4a3f21';
const SPOOFED_USER = '99999999-9999-4999-8999-999999999999';

// Mocks: supabase-js createClient captures options; next/headers + the project's verified
// session helper (createSessionClient().auth.getUser()) are driven by globalThis.__actorState.
const supabaseMock = uri(`export const createClient = (url, key, options) => {
  globalThis.__actorState.createClientCalls.push({ url, key, options });
  return { options };
};`);
const configMock = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'sb_publishable_test' });");
const headersMock = uri(`export const cookies = async () => {
  const state = globalThis.__actorState;
  if (state.noRequestScope) throw new Error('cookies() was called outside a request scope');
  return state.cookieStore;
};`);
const authServerMock = uri(`export const createSessionClient = async () => {
  const state = globalThis.__actorState;
  state.sessionClientCalls += 1;
  return { auth: { getUser: async () => {
    state.getUserCalls += 1;
    if (state.authError) return { data: { user: null }, error: { message: 'invalid JWT' } };
    return { data: { user: state.sessionUser ? { id: state.sessionUser } : null }, error: null };
  } } };
};`);
const serverSource = (await readFile(new URL('../lib/supabase/server.ts', import.meta.url), 'utf8'))
  .replace('from "@supabase/supabase-js"', `from '${supabaseMock}'`)
  .replace('from "./config"', `from '${configMock}'`)
  .replace('import("next/headers")', `import('${headersMock}')`)
  .replace('import("@/lib/auth/server")', `import('${authServerMock}')`);
assert.ok(serverSource.includes(headersMock) && serverSource.includes(authServerMock), 'test must mock the session lookup');
const server = await import(uri(compile(serverSource)));

const originalFetch = globalThis.fetch;
after(() => { globalThis.fetch = originalFetch; });

function setup({ sessionUser = SESSION_USER, authError = false, noRequestScope = false } = {}) {
  const state = {
    createClientCalls: [], sessionClientCalls: 0, getUserCalls: 0, sent: [],
    cookieStore: { requestId: Symbol('request') }, sessionUser, authError, noRequestScope,
  };
  globalThis.__actorState = state;
  globalThis.fetch = async (input, init) => {
    state.sent.push({ input, init, headers: new Headers(init?.headers) });
    return new Response('[]', { status: 200 });
  };
  return state;
}

function adminFetch(state) {
  server.createSupabaseAdminClient('https://hope.example.test', 'sb_secret_test', 'sb_publishable_test');
  return state.createClientCalls.at(-1).options.global.fetch;
}

test('admin client sends x-hope-actor with the verified session user uuid', async () => {
  const state = setup();
  const fetch = adminFetch(state);
  await fetch('https://hope.example.test/rest/v1/customer', { method: 'PATCH', headers: { apikey: 'k', 'Content-Type': 'application/json' } });
  const sent = state.sent[0];
  assert.equal(sent.headers.get('x-hope-actor'), SESSION_USER);
  assert.equal(sent.headers.get('apikey'), 'k');
  assert.equal(sent.headers.get('content-type'), 'application/json');
  assert.equal(sent.init.method, 'PATCH');
  assert.equal(sent.init.cache, 'no-store');
  assert.equal(server.AUDIT_ACTOR_HEADER, 'x-hope-actor');
});

test('a client-supplied x-hope-actor is never forwarded; only the verified session wins', async () => {
  const state = setup();
  const fetch = adminFetch(state);
  await fetch('https://hope.example.test/rest/v1/sales', { headers: { 'x-hope-actor': SPOOFED_USER } });
  assert.equal(state.sent[0].headers.get('x-hope-actor'), SESSION_USER);

  const anonymous = setup({ sessionUser: null });
  const anonymousFetch = adminFetch(anonymous);
  await anonymousFetch('https://hope.example.test/rest/v1/sales', { headers: { 'X-Hope-Actor': SPOOFED_USER } });
  assert.equal(anonymous.sent[0].headers.has('x-hope-actor'), false);

  const request = setup({ sessionUser: null });
  const requestFetch = adminFetch(request);
  await requestFetch(new Request('https://hope.example.test/rest/v1/sales', { headers: { 'x-hope-actor': SPOOFED_USER } }));
  assert.equal(request.sent[0].headers.has('x-hope-actor'), false);
});

test('the header is omitted with no verified session, an Auth error, or no request scope', async () => {
  for (const options of [{ sessionUser: null }, { authError: true }, { noRequestScope: true }, { sessionUser: 'not-a-uuid' }]) {
    const state = setup(options);
    const fetch = adminFetch(state);
    await fetch('https://hope.example.test/rest/v1/product', { headers: {} });
    assert.equal(state.sent[0].headers.has('x-hope-actor'), false, JSON.stringify(options));
  }
  const outside = setup({ noRequestScope: true });
  await adminFetch(outside)('https://hope.example.test/rest/v1/product');
  assert.equal(outside.getUserCalls, 0);
});

test('the verified lookup runs once per request and never creates another admin client', async () => {
  const state = setup();
  const fetch = adminFetch(state);
  await Promise.all([
    fetch('https://hope.example.test/rest/v1/customer'),
    fetch('https://hope.example.test/rest/v1/product'),
    fetch('https://hope.example.test/rest/v1/app_user'),
  ]);
  assert.equal(state.getUserCalls, 1);
  assert.equal(state.createClientCalls.length, 1);
  assert.deepEqual(state.sent.map(({ headers }) => headers.get('x-hope-actor')), [SESSION_USER, SESSION_USER, SESSION_USER]);

  state.cookieStore = { requestId: Symbol('next request') };
  state.sessionUser = '0f0e0d0c-0b0a-4908-8706-050403020100';
  await fetch('https://hope.example.test/rest/v1/customer');
  assert.equal(state.getUserCalls, 2);
  assert.equal(state.sent.at(-1).headers.get('x-hope-actor'), '0f0e0d0c-0b0a-4908-8706-050403020100');
});

test('withAuditActorHeader validates the resolved id and survives resolver failures', async () => {
  const sent = [];
  const base = async (input, init) => { sent.push(new Headers(init.headers)); return new Response(null, { status: 204 }); };
  await server.withAuditActorHeader(base, async () => SESSION_USER.toUpperCase())('https://x.test');
  await server.withAuditActorHeader(base, async () => 'system:service_role')('https://x.test');
  await server.withAuditActorHeader(base, async () => { throw new Error('auth down'); })('https://x.test', { headers: { 'x-hope-actor': SPOOFED_USER } });
  assert.deepEqual(sent.map((headers) => headers.get('x-hope-actor')), [SESSION_USER, null, null]);
});

test('admin client still refuses publishable keys and the public client sends no actor', () => {
  const state = setup();
  assert.throws(() => server.createSupabaseAdminClient('https://hope.example.test', 'sb_publishable_test'), /secret key is required/);
  assert.throws(() => server.createSupabaseAdminClient('https://hope.example.test', 'same', 'same'), /secret key is required/);
  server.createSupabasePublicServerClient();
  assert.equal(state.createClientCalls.at(-1).options.global, undefined);
});

// Readable identities in the Superadmin audit log viewer.
const auditSource = await readFile(new URL('../lib/audit-log.ts', import.meta.url), 'utf8');
const auditModuleUri = uri(compile(auditSource));
const { auditActorLabel, isAuthUserId } = await import(auditModuleUri);

test('audit actors are shown as readable identities', () => {
  const emails = new Map([[SESSION_USER, 'user1@hope.test']]);
  assert.equal(auditActorLabel(SESSION_USER, emails), 'user1@hope.test');
  assert.equal(auditActorLabel(SESSION_USER.toUpperCase(), emails), 'user1@hope.test');
  assert.equal(auditActorLabel(SPOOFED_USER, emails), `Unknown user (${SPOOFED_USER})`);
  assert.equal(auditActorLabel('system:service_role', emails), 'System (service_role)');
  assert.equal(auditActorLabel('admin@hope.test', emails), 'admin@hope.test');
  assert.equal(isAuthUserId('admin@hope.test'), false);
});

test('audit viewer resolves stored auth uuids to app_user emails with one batched lookup', async () => {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = { calls: [] };
  globalThis.__auditActorState = state;
  const rows = [
    { audit_id: 3, table_name: 'customer', action: 'EDIT', record_key: 'C0001', action_by: 'user1@hope.test', action_at: '2026-12-07T05:01:00Z' },
    { audit_id: 2, table_name: 'customer', action: 'ADD', record_key: 'C0002', action_by: SESSION_USER, action_at: '2026-12-06T05:01:00Z' },
    { audit_id: 1, table_name: 'product', action: 'DELETE', record_key: 'P0001', action_by: 'system:service_role', action_at: '2026-12-05T05:01:00Z' },
  ];
  state.rows = rows;
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({ from(table) {
    const state = globalThis.__auditActorState;
    const call = { table, filters: [] };
    state.calls.push(call);
    const query = {
      select(columns) { call.columns = columns; return query; },
      eq(...args) { call.filters.push(['eq', ...args]); return query; },
      gte() { return query; }, lt() { return query; },
      in(...args) { call.filters.push(['in', ...args]); return query; },
      order() { return query; },
      range() { return query; },
      then(resolve, reject) {
        const data = table === 'app_user'
          ? [{ auth_user_id: '${SESSION_USER}', email: 'user1@hope.test' }]
          : state.rows;
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      },
    };
    return query;
  } });`);
  const accessModule = uri("export const loadCurrentErpModules = async () => ({ role: 'superadmin', unavailable: false, modules: [] });");
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'sb_publishable_test' });");
  const serverAuditSource = (await readFile(new URL('../lib/audit-log-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/audit-log'", `from '${auditModuleUri}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  const { auditLogDependencies } = await import(uri(compile(serverAuditSource)));
  const result = await auditLogDependencies().listAuditLog({ actor: '', action: '', table: '', recordKey: '', from: '', to: '', page: 1 });
  assert.deepEqual(result.rows.map(({ actor, actorLabel }) => [actor, actorLabel]), [
    ['user1@hope.test', 'user1@hope.test'],
    [SESSION_USER, 'user1@hope.test'],
    ['system:service_role', 'System (service_role)'],
  ]);
  const userCalls = state.calls.filter(({ table }) => table === 'app_user');
  assert.equal(userCalls.length, 1);
  assert.equal(userCalls[0].columns, 'auth_user_id,email');
  assert.deepEqual(userCalls[0].filters, [['in', 'auth_user_id', [SESSION_USER]]]);

  state.rows = rows.filter(({ action_by }) => action_by !== SESSION_USER);
  state.calls.length = 0;
  await auditLogDependencies().listAuditLog({ actor: '', action: '', table: '', recordKey: '', from: '', to: '', page: 1 });
  assert.equal(state.calls.some(({ table }) => table === 'app_user'), false);
});
