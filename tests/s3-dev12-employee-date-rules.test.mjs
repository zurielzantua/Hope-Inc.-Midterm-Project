// S3-DEV-12: Employee create requests enforce the guide's date order and data-exposure rules.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compiled = new Map();
async function load(path) {
  if (compiled.has(path)) return compiled.get(path);
  let source = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');
  for (const [, spec] of source.matchAll(/from '@\/([^']+)'/g)) {
    source = source.replaceAll(`from '@/${spec}'`, `from '${await load(`${spec}.ts`)}'`);
  }
  const output = uri(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText);
  compiled.set(path, output);
  return output;
}

const { handleCreateEmployeeRequest, SEPARATION_BEFORE_HIRE_MESSAGE, BIRTH_AFTER_HIRE_MESSAGE } =
  await import(await load('lib/employee-mutations.ts'));
const ORIGIN = "http://127.0.0.1:3000";
const post = (body, method = "POST") => new Request(`${ORIGIN}/api/x`, {
  method, headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const hr = (rights) => ({ userId: "11111111-1111-4111-8111-111111111111", role: "admin", modules: [{ code: "human_resources", name: "Human Resources", href: "/erp/modules/human-resources" }], rights });

function deps(role = 'admin') {
  const saved = [];
  return { saved, appOrigin: ORIGIN, getActor: async () => ({ ...hr(['add_employee']), role }),
    createEmployee: async (input) => { saved.push(input); }, updateEmployee: async () => true, updateEmployeeStatus: async () => true };
}
const base = { employeeNo: 'e1001', firstName: ' Ana ', lastName: 'Reyes', gender: 'F', birthDate: '1990-05-01', hireDate: '2020-01-15', separationDate: null };

test('separation and hire on the same day, and birth on the hire date, are allowed', async () => {
  const d = deps();
  assert.equal((await handleCreateEmployeeRequest(post({ ...base, birthDate: '2020-01-15', separationDate: '2020-01-15' }), d)).status, 201);
  assert.equal(d.saved[0].employeeNo, 'E1001');
  assert.equal(d.saved[0].firstName, 'Ana');
});

test('separation one day before hire is refused with the guide message', async () => {
  const response = await handleCreateEmployeeRequest(post({ ...base, separationDate: '2020-01-14' }), deps());
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, SEPARATION_BEFORE_HIRE_MESSAGE);
});

test('birth one day after hire is refused with the guide message', async () => {
  const response = await handleCreateEmployeeRequest(post({ ...base, birthDate: '2020-01-16' }), deps());
  assert.equal((await response.json()).error, BIRTH_AFTER_HIRE_MESSAGE);
});

test('impossible calendar dates are rejected, not rolled over', async () => {
  for (const hireDate of ['2023-02-29', '2020-04-31', '2020-13-01', '2020-1-15']) {
    const d = deps();
    assert.equal((await handleCreateEmployeeRequest(post({ ...base, hireDate }), d)).status, 400, hireDate);
    assert.equal(d.saved.length, 0);
  }
  assert.equal((await handleCreateEmployeeRequest(post({ ...base, hireDate: '2024-02-29' }), deps())).status, 201);
});

test('a User cannot send Birth Date, which only Admins and Superadmins manage', async () => {
  const user = deps('user');
  assert.equal((await handleCreateEmployeeRequest(post(base), user)).status, 400);
  const { birthDate, ...withoutBirthDate } = base;
  assert.equal((await handleCreateEmployeeRequest(post(withoutBirthDate), user)).status, 201);
  assert.ok(!('birthDate' in user.saved[0]));
});

test('gender must be M or F and names are limited to 15 characters', async () => {
  assert.equal((await handleCreateEmployeeRequest(post({ ...base, gender: 'X' }), deps())).status, 400);
  assert.equal((await handleCreateEmployeeRequest(post({ ...base, lastName: 'L'.repeat(16) }), deps())).status, 400);
  assert.equal((await handleCreateEmployeeRequest(post({ ...base, lastName: 'L'.repeat(15) }), deps())).status, 201);
});
