import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8');
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { checkRequestOrigin, resolveRedirect } = await import(`data:text/javascript;base64,${Buffer.from(output).toString('base64')}`);

const post = (url, origin) => new Request(url, {
  method: 'POST',
  headers: origin ? { origin, 'content-type': 'application/json' } : { 'content-type': 'application/json' },
  body: '{}',
});

function inProduction(t) {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  t.after(() => { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; });
}

test('production accepts an http app URL on a loopback host', (t) => {
  inProduction(t);
  for (const configured of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000']) {
    const origin = new URL(configured).origin;
    assert.deepEqual(checkRequestOrigin(post(`${origin}/api/customers`, origin), configured), { ok: true }, configured);
  }
});

test('production refuses an http app URL on any non-loopback host', (t) => {
  inProduction(t);
  for (const configured of ['http://hope.example', 'http://192.168.1.10:3000', 'http://localhost.attacker.example:3000']) {
    assert.deepEqual(
      checkRequestOrigin(post('http://hope.example/api/customers', 'http://hope.example'), configured),
      { ok: false, reason: 'misconfigured' },
      configured,
    );
  }
  assert.deepEqual(checkRequestOrigin(post('https://hope.example/api/customers', 'https://hope.example'), 'https://hope.example'), { ok: true });
});

test('localhost, 127.0.0.1 and [::1] are equivalent in production only when the ports match', (t) => {
  inProduction(t);
  // `next start` reports the host as localhost while the browser used 127.0.0.1.
  assert.deepEqual(checkRequestOrigin(post('http://localhost:3000/api/customers', 'http://127.0.0.1:3000'), 'http://localhost:3000'), { ok: true });
  assert.deepEqual(checkRequestOrigin(post('http://localhost:3000/api/customers', 'http://127.0.0.1:3000'), undefined), { ok: true });
  assert.deepEqual(checkRequestOrigin(post('http://localhost:3000/api/customers', 'http://[::1]:3000'), 'http://127.0.0.1:3000'), { ok: true });
  assert.deepEqual(checkRequestOrigin(post('http://0.0.0.0:3000/api/customers', 'http://127.0.0.1:3000'), 'http://localhost:3000'), { ok: true });

  assert.deepEqual(
    checkRequestOrigin(post('http://localhost:3000/api/customers', 'http://127.0.0.1:4000'), 'http://localhost:3000'),
    { ok: false, reason: 'untrusted' },
  );
  assert.deepEqual(
    checkRequestOrigin(post('http://localhost:3000/api/customers', 'https://127.0.0.1:3000'), 'http://localhost:3000'),
    { ok: false, reason: 'untrusted' },
  );
});

test('a foreign or missing origin is still refused on a loopback deployment', (t) => {
  inProduction(t);
  for (const origin of ['https://attacker.example', 'http://attacker.example:3000', 'http://192.168.1.10:3000', 'null']) {
    assert.deepEqual(
      checkRequestOrigin(post('http://localhost:3000/api/customers', origin), 'http://localhost:3000'),
      { ok: false, reason: 'untrusted' },
      origin,
    );
  }
  assert.deepEqual(checkRequestOrigin(post('http://localhost:3000/api/customers'), 'http://localhost:3000'), { ok: false, reason: 'untrusted' });
  assert.deepEqual(
    resolveRedirect(post('http://localhost:3000/api/auth/setup', 'https://attacker.example'), 'http://localhost:3000', '/set-password'),
    { ok: false, reason: 'untrusted' },
  );
});
