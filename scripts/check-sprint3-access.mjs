// S3-TST-07: signed-in role check for Human Resources.
// Usage (credentials come from the environment and are never printed):
//   HOPE_ADMIN_EMAIL=... HOPE_ADMIN_PASSWORD=... HOPE_USER_EMAIL=... HOPE_USER_PASSWORD=... \
//     node scripts/check-sprint3-access.mjs [http://127.0.0.1:3000]
// The User account must not have the Human Resources module.
// Write probes use an employee number that does not exist, so no record can change.
import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Run this against a local ERP instance.');
for (const key of ['HOPE_ADMIN_EMAIL', 'HOPE_ADMIN_PASSWORD', 'HOPE_USER_EMAIL', 'HOPE_USER_PASSWORD']) {
  assert.ok(process.env[key], `Set ${key}.`);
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

async function signIn(email, password, label) {
  const response = await request('', '/api/auth/login', 'POST', { email, password });
  assert.equal(response.status, 200, `sign-in failed for the ${label} account`);
  return response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
}

let passed = 0;
async function check(name, run) {
  await run();
  passed += 1;
  console.log(`PASS ${name}`);
}

const admin = await signIn(process.env.HOPE_ADMIN_EMAIL, process.env.HOPE_ADMIN_PASSWORD, 'Admin');
const user = await signIn(process.env.HOPE_USER_EMAIL, process.env.HOPE_USER_PASSWORD, 'User');

for (const [path, key] of [['/api/department', 'departments'], ['/api/job', 'jobs'], ['/api/employee', 'employees']]) {
  await check(`Admin lists ${key} with Stamp and status counts`, async () => {
    const response = await request(admin, path);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.ok(data[key].length > 0);
    assert.ok('counts' in data);
    assert.ok(data[key].every((row) => 'stamp' in row));
  });
  await check(`User without Human Resources cannot list ${key}`, async () => {
    const response = await request(user, path);
    assert.equal(response.status, 403);
    const data = await response.json();
    assert.ok(!(key in data));
  });
}

await check('Admin employee list keeps separation apart from record deletion', async () => {
  const data = await (await request(admin, '/api/employee')).json();
  assert.ok(data.employees.every((row) => 'employmentStatus' in row && 'recordStatus' in row));
});

const history = { jobCode: 'Q901', departmentCode: 'Q901', effectiveDate: '2026-12-09', salary: '1.00' };
await check('User cannot add Job History', async () => {
  assert.equal((await request(user, '/api/employee/ZZ999/history', 'POST', history)).status, 403);
});
await check('Admin Job History for an unknown employee is refused without writing', async () => {
  assert.equal((await request(admin, '/api/employee/ZZ999/history', 'POST', history)).status, 409);
});

console.log(`${passed} checks passed.`);
