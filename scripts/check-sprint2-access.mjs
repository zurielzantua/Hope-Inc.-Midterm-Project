// S2-TST-07: signed-in role check for Customers, Products and Price History.
// Usage (credentials come from the environment and are never printed):
//   HOPE_ADMIN_EMAIL=... HOPE_ADMIN_PASSWORD=... HOPE_USER_EMAIL=... HOPE_USER_PASSWORD=... \
//     node scripts/check-sprint2-access.mjs [http://127.0.0.1:3000]
// The User account must have Customer and Product access but no Price History rights.
// Write probes use a product code that does not exist, so no record can change.
import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Run this against a local ERP instance.');
for (const key of ['HOPE_ADMIN_EMAIL', 'HOPE_ADMIN_PASSWORD', 'HOPE_USER_EMAIL', 'HOPE_USER_PASSWORD']) {
  assert.ok(process.env[key], `Set ${key}.`);
}

async function signIn(email, password) {
  const response = await request('', '/api/auth/login', 'POST', { email, password });
  assert.equal(response.status, 200, `sign-in failed for the ${email === process.env.HOPE_ADMIN_EMAIL ? 'Admin' : 'User'} account`);
  return response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
}

function request(cookie, path, method = 'GET', body) {
  return fetch(new URL(path, base), {
    method,
    headers: { Origin: base.origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
}

let passed = 0;
async function check(name, run) {
  await run();
  passed += 1;
  console.log(`PASS ${name}`);
}

const admin = await signIn(process.env.HOPE_ADMIN_EMAIL, process.env.HOPE_ADMIN_PASSWORD);
const user = await signIn(process.env.HOPE_USER_EMAIL, process.env.HOPE_USER_PASSWORD);

for (const [path, key] of [['/api/customer', 'customers'], ['/api/product', 'products']]) {
  await check(`Admin sees ${key} with Status, Stamp and status counts`, async () => {
    const response = await request(admin, path);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.ok(data[key].length > 0);
    assert.ok('counts' in data);
    assert.ok(data[key].every((row) => 'status' in row && 'stamp' in row));
  });
  await check(`User sees only active ${key}, without Status or Stamp`, async () => {
    const response = await request(user, path);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.ok(!('counts' in data));
    assert.ok(data[key].every((row) => !('status' in row) && !('stamp' in row)));
  });
}

await check('User without Price History rights cannot add a price', async () => {
  const response = await request(user, '/api/product/ZZ9999/price-history', 'POST', { effectiveDate: '2026-12-09', unitPrice: '1.00' });
  assert.equal(response.status, 403);
});
await check('Admin price write for an unknown product is refused without writing', async () => {
  const response = await request(admin, '/api/product/ZZ9999/price-history', 'POST', { effectiveDate: '2026-12-09', unitPrice: '1.00' });
  assert.equal(response.status, 404);
});
await check('Cross-origin writes are refused before authorization', async () => {
  const response = await fetch(new URL('/api/product/ZZ9999/price-history', base), {
    method: 'POST',
    headers: { Origin: 'https://example.invalid', 'Content-Type': 'application/json', Cookie: admin },
    body: JSON.stringify({ effectiveDate: '2026-12-09', unitPrice: '1.00' }),
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(response.status, 403);
});

console.log(`${passed} checks passed.`);
