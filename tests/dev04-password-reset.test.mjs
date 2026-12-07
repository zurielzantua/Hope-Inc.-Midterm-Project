import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const originSource = await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8');
const originOutput = ts.transpileModule(originSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const originUrl = `data:text/javascript;base64,${Buffer.from(originOutput).toString('base64')}`;
const source = (await readFile(new URL('../lib/auth/password-reset.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originUrl}'`);
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { handlePasswordResetRequest, handleVerifyPasswordReset, handlePasswordResetStatus, handleCompletePasswordReset } =
  await import(`data:text/javascript;base64,${Buffer.from(output).toString('base64')}`);

const post = (path, body, origin = 'https://hope.example') => new Request(`https://hope.example${path}`, {
  method: 'POST',
  headers: { origin, 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

function dependencies(overrides = {}) {
  const calls = [];
  return {
    calls,
    appOrigin: 'https://hope.example',
    requestReset: async (email, redirectTo) => {
      calls.push(['requestReset', email, redirectTo]);
      if (overrides.requestError) throw overrides.requestError;
    },
    verifyRecovery: async (tokenHash, type) => {
      calls.push(['verifyRecovery', tokenHash, type]);
      if (overrides.verifyError) throw overrides.verifyError;
      return overrides.verified ?? true;
    },
    getRecoveryUser: async () => {
      calls.push(['getRecoveryUser']);
      if (overrides.statusError) throw overrides.statusError;
      return overrides.authenticated ?? true;
    },
    completeReset: async (password) => {
      calls.push(['completeReset', password]);
      if (overrides.completeError) throw overrides.completeError;
      return overrides.completion ?? { updated: true, signedOut: true };
    },
  };
}

test('valid reset request is normalized and uses the fixed application callback', async () => {
  const deps = dependencies();
  const response = await handlePasswordResetRequest(post('/api/auth/password-reset/request', { email: ' User@Example.Test ' }), deps);
  assert.equal(response.status, 202);
  assert.deepEqual(deps.calls, [['requestReset', 'user@example.test', 'https://hope.example/reset-password']]);
  assert.deepEqual(await response.json(), { status: 'sent' });
});

test('reset requests accept Yahoo and institutional email domains', async () => {
  for (const email of ['person@yahoo.com', 'student@university.edu', 'student@dept.university.edu.ph']) {
    const deps = dependencies();
    const response = await handlePasswordResetRequest(post('/api/auth/password-reset/request', { email }), deps);
    assert.equal(response.status, 202, email);
    assert.equal(deps.calls[0][1], email);
  }
});

test('invalid, malformed, and unexpected reset request fields are rejected', async () => {
  for (const body of [null, {}, { email: 'bad-email' }, { email: 'x'.repeat(321) }, { email: 'user@example.test', role: 'admin' }]) {
    const response = await handlePasswordResetRequest(post('/api/auth/password-reset/request', body), dependencies());
    assert.equal(response.status, 400);
  }
  const malformed = new Request('https://hope.example/api/auth/password-reset/request', {
    method: 'POST', headers: { origin: 'https://hope.example', 'content-type': 'application/json' }, body: '{',
  });
  assert.equal((await handlePasswordResetRequest(malformed, dependencies())).status, 400);
});

test('reset requests are same-origin and require JSON', async () => {
  assert.equal((await handlePasswordResetRequest(post('/api/auth/password-reset/request', { email: 'user@example.test' }, 'https://attacker.example'), dependencies())).status, 403);
  const form = new Request('https://hope.example/api/auth/password-reset/request', { method: 'POST', headers: { origin: 'https://hope.example', 'content-type': 'text/plain' }, body: 'email=user@example.test' });
  assert.equal((await handlePasswordResetRequest(form, dependencies())).status, 403);
});

test('reset request accepts localhost and 127.0.0.1 origin aliases in development', async (t) => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  t.after(() => { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; });
  const deps = dependencies();
  deps.appOrigin = 'http://127.0.0.1:3000';
  const request = new Request('http://127.0.0.1:3000/api/auth/password-reset/request', {
    method: 'POST',
    headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'user@example.test' }),
  });
  const response = await handlePasswordResetRequest(request, deps);
  assert.equal(response.status, 202);
  assert.equal(deps.calls[0][2], 'http://127.0.0.1:3000/reset-password');
});

test('unknown accounts receive the same non-enumerating response as valid requests', async () => {
  const deps = dependencies({ requestError: { code: 'user_not_found', status: 404 } });
  const response = await handlePasswordResetRequest(post('/api/auth/password-reset/request', { email: 'unknown@example.test' }), deps);
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { status: 'sent' });
});

test('SMTP recipient restrictions use the same non-enumerating reset response', async () => {
  const providerError = Object.assign(new Error('Email address not authorized'), {
    code: 'email_address_not_authorized',
    status: 403,
  });
  const response = await handlePasswordResetRequest(
    post('/api/auth/password-reset/request', { email: 'person@yahoo.com' }),
    dependencies({ requestError: providerError }),
  );
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { status: 'sent' });
});

test('rate limits and service failures return generic errors', async () => {
  assert.equal((await handlePasswordResetRequest(post('/api/auth/password-reset/request', { email: 'user@example.test' }), dependencies({ requestError: { code: 'over_email_send_rate_limit', status: 429 } }))).status, 429);
  const failed = await handlePasswordResetRequest(post('/api/auth/password-reset/request', { email: 'user@example.test' }), dependencies({ requestError: new Error('private SMTP detail') }));
  assert.equal(failed.status, 503);
  assert.doesNotMatch(await failed.text(), /private SMTP detail/);
});

test('recovery verification fixes the token type and rejects invalid, expired, or reused links', async () => {
  const deps = dependencies();
  assert.equal((await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', { tokenHash: 'opaque-token-hash' }), deps)).status, 200);
  assert.deepEqual(deps.calls, [['verifyRecovery', 'opaque-token-hash', 'recovery']]);
  const expired = await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', { tokenHash: 'opaque-token-hash' }), dependencies({ verifyError: { code: 'otp_expired', status: 403 } }));
  assert.equal(expired.status, 400);
  assert.match(await expired.text(), /invalid, expired, or already used/);
  assert.equal((await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', { tokenHash: 'opaque-token-hash' }), dependencies({ verified: false }))).status, 400);
});

test('ordinary access and refresh tokens cannot establish a password-reset session', async () => {
  const deps = dependencies();
  const response = await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', {
    accessToken: 'recovery-access-token',
    refreshToken: 'recovery-refresh-token',
  }), deps);
  assert.equal(response.status, 400);
  assert.deepEqual(deps.calls, []);
});

test('recovery verification validates input and fails closed on provider errors', async () => {
  assert.equal((await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', { tokenHash: ' ' }), dependencies())).status, 400);
  assert.equal((await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', { tokenHash: 'x'.repeat(513) }), dependencies())).status, 400);
  const failed = await handleVerifyPasswordReset(post('/api/auth/password-reset/verify', { tokenHash: 'opaque-token-hash' }), dependencies({ verifyError: new Error('private Auth detail') }));
  assert.equal(failed.status, 503);
  assert.doesNotMatch(await failed.text(), /private Auth detail/);
});

test('status endpoint requires an authenticated Supabase recovery session', async () => {
  assert.equal((await handlePasswordResetStatus(dependencies())).status, 200);
  assert.equal((await handlePasswordResetStatus(dependencies({ authenticated: false }))).status, 401);
  assert.equal((await handlePasswordResetStatus(dependencies({ statusError: new Error('private Auth detail') }))).status, 503);
});

test('password reset validates matching passwords and requires a same-origin request', async () => {
  for (const body of [
    { password: 'short', confirmation: 'short' },
    { password: 'ValidPassword1', confirmation: 'different' },
    { password: 'ValidPassword1', confirmation: 'ValidPassword1', role: 'admin' },
  ]) assert.equal((await handleCompletePasswordReset(post('/api/auth/password-reset/complete', body), dependencies())).status, 400);
  assert.equal((await handleCompletePasswordReset(post('/api/auth/password-reset/complete', { password: 'ValidPassword1', confirmation: 'ValidPassword1' }, 'https://attacker.example'), dependencies())).status, 403);
});

test('password reset updates only an authenticated user and reports successful logout state', async () => {
  const deps = dependencies();
  const response = await handleCompletePasswordReset(post('/api/auth/password-reset/complete', { password: 'ValidPassword1', confirmation: 'ValidPassword1' }), deps);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'updated', signedOut: true });
  assert.deepEqual(deps.calls, [['completeReset', 'ValidPassword1']]);
  const signedOutFailed = await handleCompletePasswordReset(post('/api/auth/password-reset/complete', { password: 'ValidPassword1', confirmation: 'ValidPassword1' }), dependencies({ completion: { updated: true, signedOut: false } }));
  assert.deepEqual(await signedOutFailed.json(), { status: 'updated', signedOut: false });
  assert.equal((await handleCompletePasswordReset(post('/api/auth/password-reset/complete', { password: 'ValidPassword1', confirmation: 'ValidPassword1' }), dependencies({ completion: { updated: false, reason: 'unauthenticated' } }))).status, 401);
  assert.equal((await handleCompletePasswordReset(post('/api/auth/password-reset/complete', { password: 'ValidPassword1', confirmation: 'ValidPassword1' }), dependencies({ completion: { updated: false, reason: 'weak-password' } }))).status, 400);
});

test('recovery email keeps the one-time token in the URL fragment', async () => {
  const template = await readFile(new URL('../supabase/templates/password_recovery.html', import.meta.url), 'utf8');
  assert.match(template, /\{\{ \.RedirectTo \}\}#token_hash=\{\{ \.TokenHash \}\}&amp;type=recovery/);
  assert.doesNotMatch(template, /\?token_hash=/);

  const form = await readFile(new URL('../app/reset-password/reset-password-form.tsx', import.meta.url), 'utf8');
  assert.match(form, /body: JSON\.stringify\(\{ tokenHash \}\)/);
  assert.doesNotMatch(form, /SessionTokens|body: JSON\.stringify\(\{ accessToken/);
  assert.match(form, /fragment\.has\('access_token'\).*fragment\.has\('refresh_token'\)/s);
});

// Isolates the reset-link rule from the shared origin check (covered by its own tests).
const trustingOriginUrl = `data:text/javascript;base64,${Buffer.from(
  "export const checkRequestOrigin = () => ({ ok: true }); export const isJsonRequest = () => true;",
).toString('base64')}`;
const isolatedOutput = ts.transpileModule(
  (await readFile(new URL('../lib/auth/password-reset.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/request-origin'", `from '${trustingOriginUrl}'`),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { handlePasswordResetRequest: requestWithTrustedOrigin } =
  await import(`data:text/javascript;base64,${Buffer.from(isolatedOutput).toString('base64')}`);

test('production builds send reset links to an http app URL only on a loopback host', async (t) => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  t.after(() => { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; });

  for (const appOrigin of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000']) {
    const deps = dependencies();
    deps.appOrigin = appOrigin;
    const response = await requestWithTrustedOrigin(post('/api/auth/password-reset/request', { email: 'user@example.test' }, appOrigin), deps);
    assert.equal(response.status, 202, appOrigin);
    assert.equal(deps.calls[0][2], `${appOrigin}/reset-password`);
  }

  for (const appOrigin of ['http://hope.example', 'http://192.168.1.10:3000', 'http://localhost.attacker.example:3000']) {
    const deps = dependencies();
    deps.appOrigin = appOrigin;
    const response = await requestWithTrustedOrigin(post('/api/auth/password-reset/request', { email: 'user@example.test' }, appOrigin), deps);
    assert.equal(response.status, 503, appOrigin);
    assert.equal(deps.calls.length, 0);
  }
});
