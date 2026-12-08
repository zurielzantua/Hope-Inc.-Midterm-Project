import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const sessionModule = uri(`export const createSessionClient = async (writable) => { globalThis.__passwordResetState.calls.push(['createSessionClient', writable]); return globalThis.__passwordResetState.sessionClient; };`);
const publicModule = uri(`export const createSupabasePublicServerClient = () => globalThis.__passwordResetState.publicClient;`);
const cookieModule = uri(`export const cookies = async () => globalThis.__passwordResetState.cookieStore;`);
const source = (await readFile(new URL('../lib/auth/password-reset-server.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/server'", `from '${sessionModule}'`)
  .replace("from '@/lib/supabase/server'", `from '${publicModule}'`)
  .replace("from 'next/headers'", `from '${cookieModule}'`);
const { passwordResetDependencies } = await import(uri(compile(source)));
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

function setup(overrides = {}) {
  const state = { calls: [], user: { id: 'auth-user-1' } };
  process.env.SUPABASE_SECRET_KEY = 'test-only-password-reset-signing-secret';
  state.cookies = new Map();
  state.cookieStore = {
    get: (name) => state.cookies.has(name) ? { value: state.cookies.get(name) } : undefined,
    set: (name, value, options) => {
      state.calls.push(['cookieSet', name, options]);
      state.cookies.set(name, value);
    },
    delete: (name) => {
      state.calls.push(['cookieDelete', name]);
      state.cookies.delete(name);
    },
  };
  state.sessionClient = { auth: {
    setSession: async (tokens) => {
      state.calls.push(['setSession', tokens]);
      const session = { access_token: tokens.access_token, refresh_token: tokens.refresh_token, user: state.user };
      return overrides.setSessionResult ?? { data: { session, user: state.user }, error: null };
    },
    verifyOtp: async (input) => {
      state.calls.push(['verifyOtp', input]);
      return overrides.verifyResult ?? { data: { session: { access_token: 'access', refresh_token: 'refresh' }, user: state.user }, error: null };
    },
    getUser: async () => {
      state.calls.push(['getUser']);
      return overrides.userResult ?? { data: { user: state.user }, error: null };
    },
    getClaims: async (token) => {
      state.calls.push(['getClaims', token]);
      return overrides.claimsResult ?? { data: { claims: { sub: state.user.id, session_id: 'recovery-session-1' } }, error: null };
    },
    updateUser: async (input) => {
      state.calls.push(['updateUser', input]);
      return overrides.updateResult ?? { error: null };
    },
    signOut: async (input) => {
      state.calls.push(['signOut', input]);
      return overrides.signOutResult ?? { error: null };
    },
  } };
  state.publicClient = { auth: {
    resetPasswordForEmail: async (email, options) => {
      state.calls.push(['resetPasswordForEmail', email, options]);
      return overrides.requestResult ?? { error: null };
    },
  } };
  globalThis.__passwordResetState = state;
  return state;
}

test('request adapter uses only the public Auth recovery method and fixed redirect', async () => {
  const state = setup();
  await passwordResetDependencies().requestReset('user@example.test', 'https://hope.example/reset-password');
  assert.deepEqual(state.calls, [['resetPasswordForEmail', 'user@example.test', { redirectTo: 'https://hope.example/reset-password' }]]);
});

test('verification redeems only a recovery token and confirms its authenticated identity', async () => {
  const state = setup();
  assert.equal(await passwordResetDependencies().verifyRecovery('opaque-hash', 'recovery'), true);
  assert.deepEqual(state.calls.slice(0, 4), [
    ['createSessionClient', true],
    ['cookieDelete', 'hope_password_recovery'],
    ['verifyOtp', { token_hash: 'opaque-hash', type: 'recovery' }],
    ['getUser'],
  ]);
  assert.deepEqual(state.calls[4], ['getClaims', 'access']);
  const proof = state.cookies.get('hope_password_recovery');
  assert.equal(typeof proof, 'string');
  assert.match(proof, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  const proofCookie = state.calls.find(([name]) => name === 'cookieSet');
  assert.equal(proofCookie[2].httpOnly, true);
  assert.equal(proofCookie[2].sameSite, 'lax');
  assert.equal(proofCookie[2].secure, false);
  assert.equal(proofCookie[2].maxAge, 15 * 60);
  assert.equal(proofCookie[2].path, '/');

  const mismatch = setup({ userResult: { data: { user: { id: 'different-user' } }, error: null } });
  assert.equal(await passwordResetDependencies().verifyRecovery('opaque-hash', 'recovery'), false);
  assert.deepEqual(mismatch.calls.at(-1), ['signOut', { scope: 'local' }]);
  const missingIdentity = setup({ verifyResult: { data: { session: { access_token: 'access' }, user: null }, error: null } });
  assert.equal(await passwordResetDependencies().verifyRecovery('opaque-hash', 'recovery'), false);
  assert.deepEqual(missingIdentity.calls.at(-1), ['signOut', { scope: 'local' }]);
});

test('a recovery proof is signed, short-lived, and bound to the authenticated session', async () => {
  const state = setup();
  const deps = passwordResetDependencies();
  assert.equal(await deps.getRecoveryUser(), false);
  assert.equal(await deps.verifyRecovery('opaque-hash', 'recovery'), true);
  assert.equal(await deps.getRecoveryUser(), true);

  const expectedSession = setup({
    claimsResult: { data: { claims: { sub: 'auth-user-1', session_id: 'different-session' } }, error: null },
  });
  expectedSession.cookies.set('hope_password_recovery', state.cookies.get('hope_password_recovery'));
  assert.equal(await passwordResetDependencies().getRecoveryUser(), false);

  const tampered = setup();
  tampered.cookies.set('hope_password_recovery', `${state.cookies.get('hope_password_recovery')}x`);
  assert.equal(await passwordResetDependencies().getRecoveryUser(), false);
});

test('completion checks the signed-in identity, updates through Auth, and signs out every session', async () => {
  const state = setup();
  const deps = passwordResetDependencies();
  assert.equal(await deps.completeReset('ValidPassword1').then((result) => result.updated), false);
  assert.equal(state.calls.some(([name]) => name === 'updateUser'), false);

  assert.equal(await deps.verifyRecovery('opaque-hash', 'recovery'), true);
  state.calls.length = 0;
  assert.deepEqual(await deps.completeReset('ValidPassword1'), { updated: true, signedOut: true });
  assert.deepEqual(state.calls, [
    ['createSessionClient', true],
    ['getUser'],
    ['getClaims', undefined],
    ['updateUser', { password: 'ValidPassword1' }],
    ['signOut', { scope: 'global' }],
    ['cookieDelete', 'hope_password_recovery'],
  ]);
  const weak = setup({ updateResult: { error: { code: 'weak_password', status: 422 } } });
  const weakDeps = passwordResetDependencies();
  await weakDeps.verifyRecovery('opaque-hash', 'recovery');
  weak.calls.length = 0;
  assert.deepEqual(await weakDeps.completeReset('weak'), { updated: false, reason: 'weak-password' });
  assert.equal(weak.calls.some(([name]) => name === 'signOut'), false);
  const noSession = setup({ userResult: { data: { user: null }, error: null } });
  const noSessionDeps = passwordResetDependencies();
  await noSessionDeps.verifyRecovery('opaque-hash', 'recovery');
  noSession.calls.length = 0;
  assert.deepEqual(await noSessionDeps.completeReset('ValidPassword1'), { updated: false, reason: 'unauthenticated' });
});

test('a session already revoked by the password update counts as signed out', async () => {
  const state = setup({ signOutResult: { error: { code: 'session_not_found', status: 403 } } });
  const deps = passwordResetDependencies();
  assert.equal(await deps.verifyRecovery('opaque-hash', 'recovery'), true);
  assert.deepEqual(await deps.completeReset('ValidPassword1'), { updated: true, signedOut: true });

  const thrown = setup();
  thrown.sessionClient.auth.signOut = async () => { throw { code: 'session_not_found', status: 403 }; };
  const thrownDeps = passwordResetDependencies();
  assert.equal(await thrownDeps.verifyRecovery('opaque-hash', 'recovery'), true);
  assert.deepEqual(await thrownDeps.completeReset('ValidPassword1'), { updated: true, signedOut: true });

  const failed = setup({ signOutResult: { error: { code: 'server_error', status: 500 } } });
  const failedDeps = passwordResetDependencies();
  assert.equal(await failedDeps.verifyRecovery('opaque-hash', 'recovery'), true);
  assert.deepEqual(await failedDeps.completeReset('ValidPassword1'), { updated: true, signedOut: false });
  // When the global sign-out fails, this browser's session is still ended.
  assert.deepEqual(failed.calls.filter(([name]) => name === 'signOut').slice(-2), [['signOut', { scope: 'global' }], ['signOut', { scope: 'local' }]]);
});

test('a successful reset revokes old sessions and refresh tokens on other devices', async () => {
  const state = setup();
  const otherDeviceSessions = new Set(['laptop-session', 'phone-session']);
  const original = state.sessionClient.auth.signOut;
  state.sessionClient.auth.signOut = async (input) => {
    if (input?.scope === 'global') otherDeviceSessions.clear();
    return original(input);
  };
  const deps = passwordResetDependencies();
  assert.equal(await deps.verifyRecovery('opaque-hash', 'recovery'), true);
  assert.deepEqual(await deps.completeReset('ValidPassword1'), { updated: true, signedOut: true });
  assert.equal(otherDeviceSessions.size, 0);
  assert.equal(state.calls.some(([name, input]) => name === 'signOut' && input?.scope === 'local'), false);
});
