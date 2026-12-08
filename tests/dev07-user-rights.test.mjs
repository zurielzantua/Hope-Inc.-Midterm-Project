import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const originSource = await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8');
const originOutput = ts.transpileModule(originSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originUrl = `data:text/javascript;base64,${Buffer.from(originOutput).toString('base64')}`;
const source = (await readFile(new URL('../lib/auth/user-rights.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originUrl}'`);
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleUrl = `data:text/javascript;base64,${Buffer.from(output).toString('base64')}`;
const {
  handleReadUserRights, handleSaveUserRights, groupRights, getModuleSelection, setRightsSelection,
  initialAccessSelection, closesRightsDialog, showsRightsAction, setModuleEnabled, setModuleAll, setRightSelected,
} = await import(moduleUrl);

const targetId = '11111111-1111-4111-8111-111111111111';
const moduleNames = [
  ['customer', 'Customer', 3],
  ['product', 'Product', 6],
  ['human_resources', 'Human Resources', 13],
  ['sales', 'Sales', 7],
  ['reports', 'Reports', 7],
];
const catalog = moduleNames.flatMap(([moduleCode, moduleName, count], moduleIndex) =>
  Array.from({ length: count }, (_, index) => ({
    moduleId: moduleIndex + 1,
    moduleCode,
    moduleName,
    rightId: moduleIndex * 20 + index + 1,
    rightCode: `${moduleCode}_right_${index + 1}`,
    rightName: `${moduleName} right ${index + 1}`,
    isAssigned: false,
  })),
);

const moduleList = moduleNames.map(([moduleCode, moduleName], moduleIndex) => ({
  moduleId: moduleIndex + 1, moduleCode, moduleName, isEnabled: false,
}));

function request(method, body, url = 'https://hope.example/api/user-management/rights', origin = 'https://hope.example') {
  return new Request(url, {
    method,
    headers: { origin, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function dependencies(overrides = {}) {
  const calls = [];
  return {
    calls,
    getActor: async () => overrides.actor === undefined ? { userId: targetId, role: 'admin' } : overrides.actor,
    loadRights: async (userId) => {
      calls.push(['loadRights', userId]);
      if (overrides.readError) throw overrides.readError;
      return overrides.rights ?? catalog;
    },
    loadModules: async (userId) => {
      calls.push(['loadModules', userId]);
      if (overrides.moduleError) throw overrides.moduleError;
      return overrides.modules ?? moduleList;
    },
    saveAccess: async (userId, selection) => {
      calls.push(['saveAccess', userId, selection]);
      if (overrides.saveError) throw overrides.saveError;
      return overrides.saveResult ?? true;
    },
  };
}

test('User Management shows the full seeded catalogue grouped into five modules', async () => {
  const deps = dependencies({ actor: { userId: '22222222-2222-4222-8222-222222222222', role: 'superadmin' } });
  const response = await handleReadUserRights(request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`), deps);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.rights.length, 36);
  assert.deepEqual(groupRights(body.rights).map((module) => module.moduleName), [
    'Customer', 'Product', 'Human Resources', 'Sales', 'Reports',
  ]);
});

test('regular Users cannot read or update Rights Management', async () => {
  const read = dependencies({ actor: { userId: targetId, role: 'user' } });
  const readResponse = await handleReadUserRights(request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`), read);
  assert.equal(readResponse.status, 403);
  assert.equal(read.calls.length, 0);

  const save = dependencies({ actor: { userId: targetId, role: 'user' } });
  const saveResponse = await handleSaveUserRights(request('PATCH', { userId: targetId, moduleIds: [1], rightIds: [1] }), save);
  assert.equal(saveResponse.status, 403);
  assert.equal(save.calls.length, 0);
});

test('Admin and Superadmin updates carry only the target and permission IDs', async () => {
  for (const role of ['admin', 'superadmin']) {
    const deps = dependencies({ actor: { userId: '22222222-2222-4222-8222-222222222222', role } });
    const response = await handleSaveUserRights(request('PATCH', { userId: targetId, moduleIds: [1, 2], rightIds: [2, 8] }), deps);
    assert.equal(response.status, 200);
    assert.deepEqual(deps.calls, [['saveAccess', targetId, { moduleIds: [1, 2], rightIds: [2, 8] }]]);
  }
});

test('invalid target IDs, forged actor fields, duplicate rights, and cross-origin writes are rejected', async () => {
  const invalidTarget = await handleReadUserRights(request('GET', undefined, 'https://hope.example/api/user-management/rights?userId=not-a-uuid'), dependencies());
  assert.equal(invalidTarget.status, 400);

  for (const body of [
    { userId: targetId, moduleIds: [1], rightIds: [1], actorUserId: '22222222-2222-4222-8222-222222222222' },
    { userId: targetId, moduleIds: [1], rightIds: [1], role: 'superadmin' },
    { userId: targetId, moduleIds: [1], rightIds: [1, 1] },
    { userId: targetId, moduleIds: [1], rightIds: [0] },
    { userId: targetId, rightIds: [1] },
    { userId: targetId, moduleIds: [1, 1], rightIds: [] },
    { userId: targetId, moduleIds: [1, 2, 3, 4, 5, 6], rightIds: [] },
    { userId: targetId, moduleIds: ['1'], rightIds: [] },
  ]) {
    assert.equal((await handleSaveUserRights(request('PATCH', body), dependencies())).status, 400);
  }

  const crossOrigin = await handleSaveUserRights(
    request('PATCH', { userId: targetId, moduleIds: [], rightIds: [] }, undefined, 'https://attacker.example'),
    dependencies(),
  );
  assert.equal(crossOrigin.status, 403);
});

test('rights updates accept localhost and 127.0.0.1 origin aliases in development', async (t) => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  t.after(() => { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; });
  const response = await handleSaveUserRights(
    request('PATCH', { userId: targetId, moduleIds: [1], rightIds: [1] }, 'http://127.0.0.1:3000/api/user-management/rights', 'http://localhost:3000'),
    dependencies(),
  );
  assert.equal(response.status, 200);
});

test('a missing rights RPC fails closed without leaking database details', async () => {
  const deps = dependencies({ readError: { code: 'PGRST202', message: 'private RPC details' } });
  const response = await handleReadUserRights(request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`), deps);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /private RPC details/);

  const saveResponse = await handleSaveUserRights(request('PATCH', { userId: targetId, moduleIds: [], rightIds: [] }), dependencies({
    saveError: { code: 'PGRST202', message: 'private RPC details' },
  }));
  assert.equal(saveResponse.status, 503);
  assert.doesNotMatch(await saveResponse.text(), /private RPC details/);
});

test('incomplete permission catalogues are unavailable instead of silently omitting rights', async () => {
  const response = await handleReadUserRights(
    request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`),
    dependencies({ rights: catalog.slice(0, 35) }),
  );
  assert.equal(response.status, 503);
});

test('module checkbox and All/None updates change only rights in that module', () => {
  const current = [1, 2, 4];
  assert.deepEqual(setRightsSelection(current, [1, 2, 3], true), [1, 2, 3, 4]);
  assert.deepEqual(setRightsSelection(current, [1, 2, 3], false), [4]);
  assert.deepEqual(setRightsSelection(current, [2], false), [1, 4]);
  assert.deepEqual(getModuleSelection([1, 2, 3], [1, 2]), { checked: false, indeterminate: true });
  assert.deepEqual(getModuleSelection([1, 2, 3], [1, 2, 3]), { checked: true, indeterminate: false });
  assert.deepEqual(getModuleSelection([1, 2, 3], []), { checked: false, indeterminate: false });
});

test('server and database permission errors remain denied, and false save results are not success', async () => {
  const denied = await handleReadUserRights(
    request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`),
    dependencies({ readError: { code: '42501', message: 'rights_target_forbidden' } }),
  );
  assert.equal(denied.status, 403);

  const falseSave = await handleSaveUserRights(
    request('PATCH', { userId: targetId, moduleIds: [], rightIds: [] }),
    dependencies({ saveResult: false }),
  );
  assert.equal(falseSave.status, 503);
});

test('rights read returns the five modules with their on/off state', async () => {
  const modules = moduleList.map((module) => ({ ...module, isEnabled: module.moduleCode === 'product' }));
  const deps = dependencies({ modules });
  const response = await handleReadUserRights(request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`), deps);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.modules, modules);
  assert.deepEqual(deps.calls, [['loadRights', targetId], ['loadModules', targetId]]);

  const incomplete = await handleReadUserRights(
    request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`),
    dependencies({ modules: moduleList.slice(0, 4) }),
  );
  assert.equal(incomplete.status, 503);
  const missingRpc = await handleReadUserRights(
    request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`),
    dependencies({ moduleError: { code: 'PGRST202', message: 'private RPC details' } }),
  );
  assert.equal(missingRpc.status, 503);
  assert.doesNotMatch(await missingRpc.text(), /private RPC details/);
});

test('guide §3.8: a module can be switched on with no action rights (view only)', async () => {
  const deps = dependencies();
  const response = await handleSaveUserRights(request('PATCH', { userId: targetId, moduleIds: [2], rightIds: [] }), deps);
  assert.equal(response.status, 200);
  assert.deepEqual(deps.calls, [['saveAccess', targetId, { moduleIds: [2], rightIds: [] }]]);

  const start = initialAccessSelection(moduleList, catalog);
  assert.deepEqual(start, { moduleIds: [], rightIds: [] });
  assert.deepEqual(setModuleEnabled(start, 2, [21, 22], true), { moduleIds: [2], rightIds: [] });
});

test('module box, All/None and single rights follow the prototype rules', () => {
  const productRights = [21, 22, 23];
  let selection = { moduleIds: [1], rightIds: [1, 2] };
  selection = setModuleAll(selection, 2, productRights, true);
  assert.deepEqual(selection, { moduleIds: [1, 2], rightIds: [1, 2, 21, 22, 23] });
  // Unticking a module switches it off and clears only its rights.
  assert.deepEqual(setModuleEnabled(selection, 2, productRights, false), { moduleIds: [1], rightIds: [1, 2] });
  // None switches the module off as well.
  assert.deepEqual(setModuleAll(selection, 1, [1, 2, 3], false), { moduleIds: [2], rightIds: [21, 22, 23] });
  // Ticking a right also switches its module on; unticking keeps the module on.
  assert.deepEqual(setRightSelected({ moduleIds: [], rightIds: [] }, 3, 41, true), { moduleIds: [3], rightIds: [41] });
  assert.deepEqual(setRightSelected({ moduleIds: [3], rightIds: [41] }, 3, 41, false), { moduleIds: [3], rightIds: [] });
});

test('existing users keep modules in which they already hold rights', () => {
  const rights = catalog.map((right) => ({ ...right, isAssigned: right.rightId === 1 || right.rightId === 41 }));
  const modules = moduleList.map((module) => ({ ...module, isEnabled: module.moduleCode === 'product' }));
  assert.deepEqual(initialAccessSelection(modules, rights), { moduleIds: [1, 2, 3], rightIds: [1, 41] });
});

test('Save rights closes the dialog, shows the success message and reloads the list', async () => {
  const dialog = await readFile(new URL('../app/erp/users/rights-dialog.tsx', import.meta.url), 'utf8');
  const client = await readFile(new URL('../app/erp/users/user-management-client.tsx', import.meta.url), 'utf8');
  assert.match(dialog, /moduleIds: selection\.moduleIds, rightIds: selection\.rightIds/);
  assert.match(dialog, /disabled=\{saving \|\| !moduleOn\}/);
  assert.doesNotMatch(dialog, /Rights saved\./);
  const onSaved = client.slice(client.indexOf('onSaved={'), client.indexOf('/>', client.indexOf('onSaved={')));
  assert.match(onSaved, /setRightsUser\(null\)/);
  assert.match(onSaved, /setNotice\(`Rights saved for/);
  assert.match(onSaved, /loadUsers\(false\)/);
});

test('Escape closes the Rights dialog from anywhere unless a save is running', async () => {
  assert.equal(closesRightsDialog('Escape', false), true);
  assert.equal(closesRightsDialog('Escape', true), false);
  assert.equal(closesRightsDialog('Enter', false), false);
  const dialog = await readFile(new URL('../app/erp/users/rights-dialog.tsx', import.meta.url), 'utf8');
  assert.match(dialog, /<dialog[\s\S]*onCancel=/);
  assert.match(dialog, /dialog\?\.showModal\(\)/);
  assert.match(dialog, /if \(closesRightsDialog\('Escape', saving\)\) onClose\(\)/);
  assert.match(dialog, /headingRef\.current\?\.focus\(\)/);
  assert.match(dialog, /if \(trigger instanceof HTMLElement\) trigger\.focus\(\)/);
});

test('Rights is offered only on active User rows (guide 3.8)', async () => {
  assert.equal(showsRightsAction({ roleCode: 'user', isDeleted: false }), true);
  assert.equal(showsRightsAction({ roleCode: 'admin', isDeleted: false }), false);
  assert.equal(showsRightsAction({ roleCode: 'superadmin', isDeleted: false }), false);
  assert.equal(showsRightsAction({ roleCode: 'user', isDeleted: true }), false);
  const client = await readFile(new URL('../app/erp/users/user-management-client.tsx', import.meta.url), 'utf8');
  assert.match(client, /\{showsRightsAction\(user\) && <Button[^>]*onClick=\{\(\) => openRights\(user\)\}>Rights<\/Button>\}/);
});

test('Rights read and save refuse Admin and Superadmin targets for every caller (guide §3.8)', async () => {
  const denied = { code: '42501', message: 'rights_access_denied' };
  for (const role of ['admin', 'superadmin']) {
    const actor = { userId: '22222222-2222-4222-8222-222222222222', role };
    const read = await handleReadUserRights(
      request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`),
      dependencies({ actor, readError: denied }),
    );
    assert.equal(read.status, 403);
    assert.deepEqual(await read.json(), { error: 'You cannot manage permissions for this account.' });

    const moduleRead = await handleReadUserRights(
      request('GET', undefined, `https://hope.example/api/user-management/rights?userId=${targetId}`),
      dependencies({ actor, moduleError: denied }),
    );
    assert.equal(moduleRead.status, 403);

    const save = await handleSaveUserRights(
      request('PATCH', { userId: targetId, moduleIds: [1], rightIds: [1] }),
      dependencies({ actor, saveError: denied }),
    );
    assert.equal(save.status, 403);
  }

  // The database check behind every rights RPC only accepts active User targets.
  const migration = await readFile(new URL('../supabase/migrations/20261208140000_s1_dev_07_rights_user_targets_only.sql', import.meta.url), 'utf8');
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.can_manage_user_permissions\(p_target_user_id UUID\)/);
  assert.match(migration, /AND target_role\.role_code = 'user'\n/);
  assert.doesNotMatch(migration, /actor_role\.role_code = 'superadmin'\s*OR/);
  assert.equal(showsRightsAction({ roleCode: 'admin', isDeleted: false }), false);
  assert.equal(showsRightsAction({ roleCode: 'user', isDeleted: false }), true);
});
