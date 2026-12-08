import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const coreUrl = uri(compile(await readFile(new URL('../lib/auth/core.ts', import.meta.url), 'utf8')));
const originUrl = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const source = (await readFile(new URL('../lib/auth/google-oauth.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/core'", `from '${coreUrl}'`)
  .replace("from '@/lib/auth/request-origin'", `from '${originUrl}'`);
const {
  handleGoogleCallback, startGoogleSignIn, readGoogleIdentity, readGoogleAuthNotice, isGoogleAuthEnabled, googleAuthMessages,
  googleCallbackRedirect,
} = await import(uri(compile(source)));

const approved = { account_state: 'approved', is_blocked: false, is_deleted: false, role_code: 'user', role_is_deleted: false, setup_complete: true };
const googleUser = { userId: 'g1', email: 'alex@example.test', firstName: 'Alex', lastName: 'Rivera', createdByGoogle: true };

function deps(options = {}) {
  const calls = [];
  const accounts = [...(options.accounts ?? [approved])];
  return {
    calls,
    exchangeCode: async (code) => { calls.push(['exchange', code]); if (options.exchangeError) throw Error('provider secret'); return options.identity === undefined ? googleUser : options.identity; },
    lookupAccount: async (id) => { calls.push(['lookup', id]); if (options.lookupError) throw Error('db'); return accounts.length > 1 ? accounts.shift() : accounts[0]; },
    createPendingProfile: async (identity) => { calls.push(['create', identity.email, identity.firstName, identity.lastName]); return options.create ?? 'created'; },
    markGoogleSetupComplete: async (id) => { calls.push(['mark', id]); if (options.markError) throw Error('mark'); },
    refreshSession: async () => { calls.push(['refresh']); },
    deleteAuthUser: async (id) => { calls.push(['delete', id]); },
    signOut: async () => { calls.push(['signOut']); },
  };
}
const run = (d, input = {}) => handleGoogleCallback({ enabled: true, code: 'abc', error: null, ...input }, d);
const names = (calls) => calls.map(([name]) => name);

test('approved, set-up account is signed in and sent to the ERP', async () => {
  const d = deps();
  assert.deepEqual(await run(d), { outcome: 'signed-in', redirectTo: '/erp' });
  assert.deepEqual(d.calls, [['exchange', 'abc'], ['lookup', 'g1']]);
});

for (const [name, account, outcome] of [
  ['pending', { ...approved, account_state: 'pending' }, 'pending'],
  ['blocked', { ...approved, is_blocked: true }, 'blocked'],
  ['deleted', { ...approved, is_deleted: true }, 'denied'],
  ['inactive role', { ...approved, role_is_deleted: true }, 'denied'],
  ['setup required', { ...approved, setup_complete: false }, 'setup-required'],
]) test(`${name} account is refused like the password login and signed out`, async () => {
  const d = deps({ accounts: [account] });
  const result = await run(d);
  assert.equal(result.outcome, outcome);
  assert.equal(result.redirectTo, `/?auth=${outcome}`);
  assert.ok(names(d.calls).includes('signOut'));
  assert.ok(!names(d.calls).includes('create'));
});

test('a new Google identity becomes a pending User, never approved, and is signed out', async () => {
  const d = deps({ accounts: [null] });
  const result = await run(d);
  assert.equal(result.outcome, 'google-registered');
  assert.deepEqual(d.calls, [['exchange', 'abc'], ['lookup', 'g1'], ['create', 'alex@example.test', 'Alex', 'Rivera'], ['mark', 'g1'], ['signOut']]);
});

test('registration still finishes when the setup marker cannot be written', async () => {
  const d = deps({ accounts: [null], markError: true });
  assert.equal((await run(d)).outcome, 'google-registered');
  assert.equal(names(d.calls).at(-1), 'signOut');
});

test('a Google account whose marker is missing is repaired, then the same rules apply', async () => {
  const d = deps({ accounts: [{ ...approved, setup_complete: null }, approved] });
  assert.equal((await run(d)).outcome, 'signed-in');
  assert.deepEqual(names(d.calls), ['exchange', 'lookup', 'mark', 'lookup', 'refresh']);
  const pending = deps({ accounts: [{ ...approved, account_state: 'pending', setup_complete: null }] });
  assert.equal((await run(pending)).outcome, 'pending');
});

test('an email/password account without a setup marker is not unlocked by Google', async () => {
  const d = deps({ identity: { ...googleUser, createdByGoogle: false }, accounts: [{ ...approved, setup_complete: null }] });
  assert.equal((await run(d)).outcome, 'google-failed');
  assert.ok(!names(d.calls).includes('mark'));
});

test('an email already used by another account is refused and the orphan Google user removed', async () => {
  const d = deps({ accounts: [null], create: 'duplicate' });
  assert.equal((await run(d)).outcome, 'google-email-in-use');
  assert.deepEqual(names(d.calls), ['exchange', 'lookup', 'create', 'signOut', 'delete']);
});

test('profile creation failure is generic and creates no session', async () => {
  const d = deps({ accounts: [null], create: 'failed' });
  assert.equal((await run(d)).outcome, 'google-failed');
  assert.ok(!names(d.calls).includes('mark'));
  assert.equal(names(d.calls).at(-1), 'signOut');
});

test('an identity not created by Google is never given a new profile', async () => {
  const d = deps({ accounts: [null], identity: { ...googleUser, createdByGoogle: false } });
  assert.equal((await run(d)).outcome, 'denied');
  assert.ok(!names(d.calls).includes('create'));
});

test('a Google identity without an email is refused', async () => {
  const d = deps({ accounts: [null], identity: { ...googleUser, email: null } });
  assert.equal((await run(d)).outcome, 'denied');
});

test('disabled, cancelled, missing code and failed exchange never touch accounts', async () => {
  for (const [input, outcome] of [[{ enabled: false }, 'google-unavailable'], [{ error: 'access_denied' }, 'google-cancelled'], [{ code: null }, 'google-cancelled']]) {
    const d = deps();
    assert.equal((await run(d, input)).outcome, outcome);
    assert.deepEqual(d.calls, []);
  }
  for (const options of [{ identity: null }, { exchangeError: true }]) {
    const d = deps(options);
    assert.equal((await run(d)).outcome, 'google-failed');
    assert.deepEqual(names(d.calls), ['exchange', 'signOut']);
  }
});

test('database errors fail closed and sign out', async () => {
  const d = deps({ lookupError: true });
  assert.equal((await run(d)).outcome, 'google-failed');
  assert.equal(names(d.calls).at(-1), 'signOut');
});

test('identity is read from the Auth user returned by the code exchange', () => {
  assert.deepEqual(readGoogleIdentity({ id: 'g1', email: ' Alex@Example.test ', app_metadata: { provider: 'google' }, user_metadata: { given_name: 'Alex', family_name: 'Rivera' } }),
    { userId: 'g1', email: 'alex@example.test', firstName: 'Alex', lastName: 'Rivera', createdByGoogle: true });
  assert.deepEqual(readGoogleIdentity({ id: 'g2', email: 'sam@example.test', app_metadata: { provider: 'email' }, user_metadata: { full_name: 'Sam De la Cruz' } }),
    { userId: 'g2', email: 'sam@example.test', firstName: 'Sam', lastName: 'De la Cruz', createdByGoogle: false });
  const fallback = readGoogleIdentity({ id: 'g3', email: 'mono@example.test', app_metadata: { provider: 'google' }, user_metadata: {} });
  assert.equal(fallback.firstName, 'mono');
  assert.equal(fallback.lastName, 'Google');
  assert.equal(readGoogleIdentity({ id: 'g4', email: 'x', user_metadata: { given_name: 'A'.repeat(300) } }).firstName.length, 100);
  assert.equal(readGoogleIdentity(null), null);
  assert.equal(readGoogleIdentity({ email: 'a@b.c' }), null);
});

test('only known notices are shown on the sign-in page', () => {
  assert.equal(readGoogleAuthNotice('pending'), 'pending');
  assert.equal(readGoogleAuthNotice('<script>'), null);
  assert.equal(readGoogleAuthNotice('toString'), null);
  assert.equal(googleAuthMessages.pending.text, 'Your account is awaiting approval.');
  assert.equal(isGoogleAuthEnabled('true'), true);
  assert.equal(isGoogleAuthEnabled(undefined), false);
  assert.equal(isGoogleAuthEnabled('1'), false);
});

const post = (origin) => new Request('http://127.0.0.1:3000/api/auth/google', { method: 'POST', headers: origin ? { origin } : {} });

test('start requests the Google redirect with a same-origin callback', async () => {
  let requested;
  const location = await startGoogleSignIn(post('http://127.0.0.1:3000'), { enabled: true, appUrl: undefined, signInWithOAuth: async (redirectTo) => { requested = redirectTo; return 'https://project.supabase.co/auth/v1/authorize?provider=google'; } });
  assert.equal(requested, 'http://127.0.0.1:3000/auth/callback');
  assert.equal(location, 'https://project.supabase.co/auth/v1/authorize?provider=google');
});

test('start refuses cross-site posts, disabled config and odd provider URLs', async () => {
  let called = false;
  const signInWithOAuth = async () => { called = true; return 'https://project.supabase.co/auth/v1/authorize'; };
  assert.equal(await startGoogleSignIn(post('https://evil.example'), { enabled: true, appUrl: undefined, signInWithOAuth }), '/?auth=google-failed');
  assert.equal(await startGoogleSignIn(post(null), { enabled: true, appUrl: undefined, signInWithOAuth }), '/?auth=google-failed');
  assert.equal(await startGoogleSignIn(post('http://127.0.0.1:3000'), { enabled: false, appUrl: undefined, signInWithOAuth }), '/?auth=google-unavailable');
  assert.equal(called, false);
  assert.equal(await startGoogleSignIn(post('http://127.0.0.1:3000'), { enabled: true, appUrl: undefined, signInWithOAuth: async () => 'javascript:alert(1)' }), '/?auth=google-failed');
  assert.equal(await startGoogleSignIn(post('http://127.0.0.1:3000'), { enabled: true, appUrl: undefined, signInWithOAuth: async () => { throw Error('secret'); } }), '/?auth=google-failed');
});

test('a "Last, First" Google display name is split at the comma', () => {
  const identity = readGoogleIdentity({ id: 'g5', email: 'zuriel@example.test', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'ZANTUA, ZURIEL', name: 'ZANTUA, ZURIEL' } });
  assert.equal(identity.firstName, 'ZURIEL');
  assert.equal(identity.lastName, 'ZANTUA');
  const spaced = readGoogleIdentity({ id: 'g6', email: 'ana@example.test', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Dela Cruz, Ana Marie' } });
  assert.deepEqual([spaced.firstName, spaced.lastName], ['Ana Marie', 'Dela Cruz']);
  const given = readGoogleIdentity({ id: 'g7', email: 'b@example.test', app_metadata: { provider: 'google' }, user_metadata: { given_name: 'Bea', family_name: 'Santos', full_name: 'Santos, Bea' } });
  assert.deepEqual([given.firstName, given.lastName], ['Bea', 'Santos']);
});

test('the Google callback redirects on the configured app origin, where the session cookie was set', () => {
  // next start can report the request as localhost while Google returned to 127.0.0.1.
  assert.equal(googleCallbackRedirect('/erp', 'http://localhost:3000/auth/callback?code=x', 'http://127.0.0.1:3000').toString(), 'http://127.0.0.1:3000/erp');
  assert.equal(googleCallbackRedirect('/?auth=pending', 'http://localhost:3000/auth/callback', 'https://hope-erp.example/').toString(), 'https://hope-erp.example/?auth=pending');
  // Without (or with an unusable) configuration the request origin is kept.
  assert.equal(googleCallbackRedirect('/erp', 'https://hope-erp.example/auth/callback', undefined).toString(), 'https://hope-erp.example/erp');
  assert.equal(googleCallbackRedirect('/erp', 'https://hope-erp.example/auth/callback', 'not a url').toString(), 'https://hope-erp.example/erp');
  assert.equal(googleCallbackRedirect('/erp', 'https://hope-erp.example/auth/callback', 'javascript:alert(1)').toString(), 'https://hope-erp.example/erp');
});
