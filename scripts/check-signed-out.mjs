import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(
  base.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname),
  'Pass the HTTP URL of a running local ERP instance.',
);

const paths = [
  '/api/auth/me',
  '/api/department',
  '/api/employee',
  '/api/sales/TR000075/details',
  '/api/sales/TR000075/payments',
  '/api/reports/top-sales',
  '/api/audit-log',
];

for (const path of paths) {
  const response = await fetch(new URL(path, base), {
    redirect: 'manual',
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(response.status, 401, `${path}: expected a signed-out response`);
  const payload = await response.json();
  assert.equal(typeof payload.error, 'string', `${path}: expected a clear error`);
  assert.ok(!('details' in payload || 'payments' in payload || 'rows' in payload),
    `${path}: response included protected records`);
  console.log(`PASS ${path}`);
}
