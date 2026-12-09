// S3-DEV-10: Department and Job delete/restore follow the guide's rights and role rules.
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

const { handleDepartmentStatusRequest } = await import(await load('lib/department-mutations.ts'));
const { handleJobStatusRequest } = await import(await load('lib/job-mutations.ts'));
const ORIGIN = 'http://127.0.0.1:3000';
const patch = (body) => new Request(`${ORIGIN}/api/x`, {
  method: 'PATCH', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const actor = (role, rights) => ({ userId: '11111111-1111-4111-8111-111111111111', role, rights,
  modules: [{ code: 'human_resources', name: 'Human Resources', href: '/erp/modules/human-resources' }] });

const cases = [
  ['Department', 'Q91', handleDepartmentStatusRequest, 'delete_department', (deps, update) => ({ ...deps, updateDepartmentStatus: update, createDepartment: async () => {}, updateDepartment: async () => true })],
  ['Job', 'Q901', handleJobStatusRequest, 'delete_job', (deps, update) => ({ ...deps, updateJobStatus: update, createJob: async () => {}, updateJob: async () => true })],
];

for (const [name, code, handle, deleteRight, build] of cases) {
  const deps = (role, rights, update = async () => true) => {
    const calls = [];
    const wrapped = async (...args) => { calls.push(args); return update(...args); };
    return { calls, value: build({ appOrigin: ORIGIN, getActor: async () => actor(role, rights) }, wrapped) };
  };

  test(`${name}: delete needs the delete right, for every role`, async () => {
    const without = deps('admin', []);
    assert.equal((await handle(patch({ isDeleted: true }), code.toLowerCase(), without.value)).status, 403);
    assert.equal(without.calls.length, 0);
    const withRight = deps('user', [deleteRight]);
    assert.equal((await handle(patch({ isDeleted: true }), ` ${code.toLowerCase()} `, withRight.value)).status, 200);
    assert.deepEqual(withRight.calls, [[code, true]], 'code is trimmed and upper-cased');
  });

  test(`${name}: only Admins and Superadmins restore`, async () => {
    const user = deps('user', [deleteRight]);
    assert.equal((await handle(patch({ isDeleted: false }), code, user.value)).status, 403);
    assert.equal(user.calls.length, 0);
    for (const role of ['admin', 'superadmin']) {
      assert.equal((await handle(patch({ isDeleted: false }), code, deps(role, []).value)).status, 200, role);
    }
  });

  test(`${name}: malformed bodies and codes never reach the database`, async () => {
    for (const body of [{}, { isDeleted: 'true' }, { isDeleted: true, stamp: 'x' }, null]) {
      const d = deps('admin', [deleteRight]);
      assert.equal((await handle(patch(body), code, d.value)).status, 400, JSON.stringify(body));
      assert.equal(d.calls.length, 0);
    }
    const d = deps('admin', [deleteRight]);
    assert.equal((await handle(patch({ isDeleted: true }), 'TOO-LONG', d.value)).status, 404);
    assert.equal(d.calls.length, 0);
  });

  test(`${name}: a stale status change returns 404 so the list is refreshed`, async () => {
    const d = deps('admin', [deleteRight], async () => false);
    assert.equal((await handle(patch({ isDeleted: true }), code, d.value)).status, 404);
  });
}
