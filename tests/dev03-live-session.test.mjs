import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// S1-DEV-03: a protected request must be confirmed with the Supabase Auth
// server (getUser), so a copied access-token cookie is refused after logout.
const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const coreUrl = uri(compile(await readFile(new URL('../lib/auth/core.ts', import.meta.url), 'utf8')));
const { verifyLiveSessionIdentity } = await import(coreUrl);

const headersUrl = uri('export const cookies = async () => ({ getAll: () => [], set: () => {} });');
const ssrUrl = uri('export const createServerClient = () => globalThis.__liveSession.client;');
const adminUrl = uri('export const createSupabaseAdminClient = () => globalThis.__liveSession.admin;');
const configUrl = uri("export const getSupabaseConfig = () => ({ url: 'https://example.test', key: 'sb_publishable_test' });");
const serverSource = (await readFile(new URL('../lib/auth/server.ts', import.meta.url), 'utf8'))
  .replace("from 'next/headers'", `from '${headersUrl}'`)
  .replace("from '@supabase/ssr'", `from '${ssrUrl}'`)
  .replace("from '@/lib/supabase/server'", `from '${adminUrl}'`)
  .replace("from '@/lib/supabase/config'", `from '${configUrl}'`)
  .replace("from '@/lib/auth/core'", `from '${coreUrl}'`);
const { authorizeRequest } = await import(uri(compile(serverSource)));

const completeUser = { id: 'u1', app_metadata: { hope_first_password_complete: true } };
const account = { account_state: 'approved', is_blocked: false, is_deleted: false, role: { role_code: 'user', is_deleted: false } };

function setup({ user = completeUser, userError = null } = {}) {
  const calls = [];
  const state = { calls, revoked: false };
  state.client = { auth: {
    getUser: async () => {
      calls.push('getUser');
      // Like GoTrue: a signed-out session id is refused even if the JWT is unexpired.
      if (state.revoked) return { data: { user: null }, error: { status: 403, code: 'session_not_found' } };
      return { data: { user }, error: userError };
    },
    getClaims: async () => { calls.push('getClaims'); return { data: { claims: { sub: 'u1', app_metadata: { hope_first_password_complete: true } } }, error: null }; },
  } };
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: account, error: null }) };
  state.admin = { from: () => query, auth: { admin: { getUserById: async () => ({ data: { user: completeUser }, error: null }) } } };
  globalThis.__liveSession = state;
  process.env.SUPABASE_SECRET_KEY = 'test-secret';
  return state;
}

test('authorizeRequest confirms the session with the Auth server once per request', async () => {
  const state = setup();
  const access = await authorizeRequest();
  assert.deepEqual(access, { allowed: true, role: 'user' });
  assert.deepEqual(state.calls, ['getUser']);
});

test('a copied access-token cookie is refused after logout revokes the session', async () => {
  const state = setup();
  assert.equal((await authorizeRequest()).allowed, true);
  state.revoked = true;
  assert.deepEqual(await authorizeRequest(), { allowed: false });
  assert.equal(state.calls.includes('getClaims'), false, 'a signature-only check must not grant access');
});

test('authorizeRequest fails closed when Auth is unavailable or setup is incomplete', async () => {
  setup({ userError: new Error('network down') });
  assert.equal((await authorizeRequest()).allowed, false);
  setup({ user: { id: 'u1', app_metadata: { hope_first_password_complete: false } } });
  assert.equal((await authorizeRequest()).allowed, false);
  const state = setup();
  state.client.auth.getUser = async () => { throw new Error('boom'); };
  assert.equal((await authorizeRequest()).allowed, false);
});

test('verifyLiveSessionIdentity reads only the server-returned Auth user', async () => {
  assert.equal(await verifyLiveSessionIdentity(async () => ({ data: { user: completeUser }, error: null })), 'u1');
  assert.equal(await verifyLiveSessionIdentity(async () => ({ data: { user: null }, error: { code: 'session_not_found' } })), null);
  assert.equal(await verifyLiveSessionIdentity(async () => ({ data: { user: { id: 'u1', app_metadata: {}, user_metadata: { hope_first_password_complete: true } } }, error: null })), null);
  assert.equal(await verifyLiveSessionIdentity(async () => ({ data: { user: { id: '', app_metadata: { hope_first_password_complete: true } } }, error: null })), null);
  assert.equal(await verifyLiveSessionIdentity(async () => { throw new Error('offline'); }), null);
});
