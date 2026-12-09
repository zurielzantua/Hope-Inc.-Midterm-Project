// S3-DEV-11: Department and Job create requests normalize codes and names exactly as the screens expect.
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

const { handleCreateDepartmentRequest } = await import(await load('lib/department-mutations.ts'));
const { handleCreateJobRequest } = await import(await load('lib/job-mutations.ts'));
const ORIGIN = "http://127.0.0.1:3000";
const post = (body, method = "POST") => new Request(`${ORIGIN}/api/x`, {
  method, headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const hr = (rights) => ({ userId: "11111111-1111-4111-8111-111111111111", role: "admin", modules: [{ code: "human_resources", name: "Human Resources", href: "/erp/modules/human-resources" }], rights });

function departmentDeps(rights = ['add_department']) {
  const saved = [];
  return { saved, appOrigin: ORIGIN, getActor: async () => hr(rights), createDepartment: async (input) => { saved.push(input); },
    updateDepartment: async () => true, updateDepartmentStatus: async () => true };
}
function jobDeps(rights = ['add_job']) {
  const saved = [];
  return { saved, appOrigin: ORIGIN, getActor: async () => hr(rights), createJob: async (input) => { saved.push(input); },
    updateJob: async () => true, updateJobStatus: async () => true };
}

test('Department codes are trimmed and upper-cased; names are trimmed', async () => {
  const deps = departmentDeps();
  const response = await handleCreateDepartmentRequest(post({ departmentCode: ' ac1 ', name: '  Accounting  ' }), deps);
  assert.equal(response.status, 201);
  assert.deepEqual(deps.saved, [{ departmentCode: 'AC1', name: 'Accounting' }]);
});

test('Department codes longer than 3 characters or with symbols are rejected before saving', async () => {
  for (const departmentCode of ['ACCT', 'A-1', 'A 1', '']) {
    const deps = departmentDeps();
    assert.equal((await handleCreateDepartmentRequest(post({ departmentCode, name: 'Accounting' }), deps)).status, 400, departmentCode);
    assert.equal(deps.saved.length, 0);
  }
});

test('Names allow 20 characters (counting emoji as one) but not 21 or control characters', async () => {
  const ok = departmentDeps();
  assert.equal((await handleCreateDepartmentRequest(post({ departmentCode: 'D1', name: 'É'.repeat(19) + '🙂' }), ok)).status, 201);
  for (const name of ['x'.repeat(21), 'Sales\tDept', '   ']) {
    const deps = departmentDeps();
    assert.equal((await handleCreateDepartmentRequest(post({ departmentCode: 'D1', name }), deps)).status, 400, JSON.stringify(name));
  }
});

test('Job codes allow up to 4 letters or numbers and are upper-cased', async () => {
  const deps = jobDeps();
  assert.equal((await handleCreateJobRequest(post({ jobCode: 'dev1', description: ' Developer ' }), deps)).status, 201);
  assert.deepEqual(deps.saved, [{ jobCode: 'DEV1', description: 'Developer' }]);
  assert.equal((await handleCreateJobRequest(post({ jobCode: 'DEV12', description: 'Developer' }), jobDeps())).status, 400);
});

test('Extra or missing fields are refused, so clients cannot set Status or Stamp', async () => {
  for (const body of [{ departmentCode: 'D1', name: 'X', stamp: 'forged' }, { departmentCode: 'D1', name: 'X', is_deleted: true }, { departmentCode: 'D1' }]) {
    const deps = departmentDeps();
    assert.equal((await handleCreateDepartmentRequest(post(body), deps)).status, 400, JSON.stringify(body));
    assert.equal(deps.saved.length, 0);
  }
});

test('A duplicate code returns 409 and a missing right returns 403 without saving', async () => {
  const duplicate = { ...departmentDeps(), createDepartment: async () => { throw { code: '23505' }; } };
  assert.equal((await handleCreateDepartmentRequest(post({ departmentCode: 'D1', name: 'X' }), duplicate)).status, 409);
  const noRight = jobDeps(['edit_job']);
  assert.equal((await handleCreateJobRequest(post({ jobCode: 'J1', description: 'X' }), noRight)).status, 403);
  assert.equal(noRight.saved.length, 0);
});
