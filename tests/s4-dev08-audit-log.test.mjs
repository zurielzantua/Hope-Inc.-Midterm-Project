import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const auditSource = await readFile(new URL('../lib/audit-log.ts', import.meta.url), 'utf8');
const auditModuleUri = uri(compile(auditSource));
const auditModule = await import(auditModuleUri);
const { auditActorPattern, handleAuditLogRequest, loadAuditLogPage } = auditModule;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
after(() => {
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
  else process.env.SUPABASE_SECRET_KEY = originalSecret;
});

const actor = (role = 'superadmin') => ({
  userId: '11111111-1111-4111-8111-111111111111', role, unavailable: false, modules: [{ code: 'sales' }],
});
const rows = [{ auditId: '79', tableName: 'sales', action: 'EDIT', recordKey: 'TR000001', actor: 'system', actionAt: '2026-11-20T10:00:00.000Z' }];
const deps = (overrides = {}) => ({
  getActor: async () => actor(),
  listAuditLog: async () => ({ rows, hasNextPage: false }),
  ...overrides,
});

test('Audit log route requires a Superadmin and returns only the summary DTO', async () => {
  assert.equal((await loadAuditLogPage({}, deps({ getActor: async () => null }))).kind, 'unauthenticated');
  assert.equal((await loadAuditLogPage({}, deps({ getActor: async () => actor('admin') }))).kind, 'forbidden');
  const result = await loadAuditLogPage({}, deps());
  assert.equal(result.kind, 'ok');
  assert.deepEqual(result.data.rows, rows);
  assert.deepEqual(Object.keys(result.data.rows[0]).sort(), ['action', 'actionAt', 'actor', 'auditId', 'recordKey', 'tableName']);
  assert.equal((await handleAuditLogRequest(new Request('https://hope.test/api/audit-log'), deps({
    getActor: async () => actor('admin'),
  }))).status, 403);
});

test('Filters validate duplicate values, action/table names, Manila dates and bounded pages', async () => {
  let captured;
  const result = await loadAuditLogPage({
    actor: 'superadmin-uuid', action: 'DELETE', table: 'sales', recordKey: 'TR000001', from: '2026-11-01', to: '2026-11-29', page: '2',
  }, deps({ listAuditLog: async (filters) => { captured = filters; return { rows, hasNextPage: true }; } }));
  assert.equal(result.kind, 'ok');
  assert.deepEqual(captured, { actor: 'superadmin-uuid', action: 'DELETE', table: 'sales', recordKey: 'TR000001', from: '2026-11-01', to: '2026-11-29', page: 2 });
  assert.equal(result.data.hasPreviousPage, true);
  assert.equal(result.data.hasNextPage, true);

  for (const filters of [
    { action: 'DROP TABLE audit_log' },
    { table: 'audit_log;delete' },
    { from: '2026-02-30' },
    { from: '2026-11-29', to: '2026-11-01' },
    { actor: 'x'.repeat(51) },
    { recordKey: 'x'.repeat(61) },
    { page: '10001' },
    { action: ['ADD', 'EDIT'] },
  ]) assert.equal((await loadAuditLogPage(filters, deps())).kind, 'invalid');
});

async function mockAuditServer() {
  process.env.SUPABASE_SECRET_KEY = 'test-only-secret';
  const state = {
    access: actor(), calls: [],
    rows: Array.from({ length: 51 }, (_, index) => ({
      audit_id: 100 - index,
      table_name: 'sales',
      action: index % 2 ? 'EDIT' : 'DELETE',
      record_key: `TR${String(index + 1).padStart(6, '0')}`,
      action_by: 'test-user',
      action_at: '2026-11-20T10:00:00.000Z',
      old_values: { email: 'must-not-read@example.test' },
      new_values: { password: 'must-not-read' },
    })),
  };
  const adminModule = uri(`export const createSupabaseAdminClient = () => ({ from(table) {
    const call = { table, filters: [], orders: [] };
    const query = {
      select(columns) { call.columns = columns; return this; },
      eq(column, value) { call.filters.push(['eq', column, value]); return this; },
      ilike(column, value) { call.filters.push(['ilike', column, value]); return this; },
      gte(column, value) { call.filters.push(['gte', column, value]); return this; },
      lt(column, value) { call.filters.push(['lt', column, value]); return this; },
      order(column, options) { call.orders.push([column, options]); return this; },
      range(from, to) { call.range = [from, to]; return this; },
      then(resolve, reject) {
        globalThis.__s4AuditServer.calls.push(call);
        return Promise.resolve({ data: globalThis.__s4AuditServer.rows, error: null }).then(resolve, reject);
      },
    };
    return query;
  } });`);
  const accessModule = uri('export const loadCurrentErpModules = async () => globalThis.__s4AuditServer.access;');
  const configModule = uri("export const getSupabaseConfig = () => ({ url: 'https://hope.example.test', key: 'publishable-test-key' });");
  const serverSource = (await readFile(new URL('../lib/audit-log-server.ts', import.meta.url), 'utf8'))
    .replace("from '@/lib/auth/erp-modules-server'", `from '${accessModule}'`)
    .replace("from '@/lib/audit-log'", `from '${auditModuleUri}'`)
    .replace("from '@/lib/supabase/server'", `from '${adminModule}'`)
    .replace("from '@/lib/supabase/config'", `from '${configModule}'`);
  globalThis.__s4AuditServer = state;
  const { auditLogDependencies } = await import(uri(compile(serverSource)));
  return { state, dependencies: auditLogDependencies() };
}

test('Audit adapter queries bounded safe fields with validated filters and deterministic order', async () => {
  const { state, dependencies } = await mockAuditServer();
  const result = await dependencies.listAuditLog({
    actor: 'test-user', action: 'DELETE', table: 'sales', recordKey: 'TR000001', from: '2026-11-01', to: '2026-11-29', page: 2,
  });
  assert.equal(result.rows.length, 50);
  assert.equal(result.hasNextPage, true);
  const query = state.calls[0];
  assert.equal(query.table, 'audit_log_superadmin');
  assert.equal(query.columns, 'audit_id,table_name,action,record_key,action_by,action_at');
  assert.doesNotMatch(query.columns, /old_values|new_values/);
  assert.deepEqual(query.filters, [
    ['ilike', 'action_by', '%test-user%'], ['eq', 'action', 'DELETE'], ['eq', 'table_name', 'sales'],
    ['eq', 'record_key', 'TR000001'],
    ['gte', 'action_at', '2026-11-01T00:00:00+08:00'], ['lt', 'action_at', '2026-11-30T00:00:00+08:00'],
  ]);
  assert.deepEqual(query.orders, [['action_at', { ascending: false }], ['audit_id', { ascending: false }]]);
  assert.deepEqual(query.range, [50, 100]);
  assert.doesNotMatch(JSON.stringify(result), /must-not-read|old_values|new_values|password|email/);

  state.access = actor('admin');
  await assert.rejects(() => dependencies.listAuditLog({ actor: '', action: '', table: '', from: '', to: '', page: 1 }));
});

test('Audit page and settings navigation stay Superadmin-only and omit payload fields', async () => {
  const page = await readFile(new URL('../app/erp/settings/audit-log/page.tsx', import.meta.url), 'utf8');
  const settings = await readFile(new URL('../app/erp/settings/page.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../app/api/audit-log/route.ts', import.meta.url), 'utf8');
  assert.match(page, /loadAuditLogPage/);
  assert.match(page, /row\.recordKey/);
  assert.match(page, /row\.actor/);
  assert.match(page, /row\.actionAt/);
  assert.doesNotMatch(page, /old_values|new_values/);
  assert.match(settings, /\/erp\/settings\/audit-log/);
  assert.match(route, /handleAuditLogRequest/);
});

test('Actor filter is a case-insensitive partial match with LIKE wildcards taken literally', async () => {
  assert.equal(auditActorPattern('  Ana@Hope '), '%Ana@Hope%');
  assert.equal(auditActorPattern('100%_sure'), '%100\\%\\_sure%');
  assert.equal(auditActorPattern('back\\slash'), '%back\\\\slash%');
  assert.equal(auditActorPattern('a*b'), '%a_b%');

  const { state, dependencies } = await mockAuditServer();
  await dependencies.listAuditLog({ actor: 'HOPE.example', action: '', table: '', recordKey: '', from: '', to: '', page: 1 });
  assert.deepEqual(state.calls[0].filters, [['ilike', 'action_by', '%HOPE.example%']]);
  await dependencies.listAuditLog({ actor: '   ', action: '', table: '', recordKey: '', from: '', to: '', page: 1 });
  assert.deepEqual(state.calls[1].filters, []);

  state.access = actor('admin');
  const before = state.calls.length;
  await assert.rejects(() => dependencies.listAuditLog({ actor: 'hope', action: '', table: '', recordKey: '', from: '', to: '', page: 1 }));
  assert.equal(state.calls.length, before);
});

test('System Settings shows user-facing wording only', async () => {
  const settings = await readFile(new URL('../app/erp/settings/page.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(settings, /DEV-\d|outside DEV/);
  assert.match(settings, /Superadmins only/);
});

test('Settings and Audit Log explain "Superadmin only" to other roles instead of a bare 404', async () => {
  const settings = await readFile(new URL('../app/erp/settings/page.tsx', import.meta.url), 'utf8');
  const audit = await readFile(new URL('../app/erp/settings/audit-log/page.tsx', import.meta.url), 'utf8');
  assert.match(settings, /if \(!canAccessSystemSettings\(moduleAccess\.role\)\) \{[\s\S]*?Superadmin only[\s\S]*?\n  \}/);
  const deniedAudit = audit.slice(audit.indexOf("if (result.kind === 'forbidden') {"), audit.indexOf("if (result.kind === 'unavailable')"));
  assert.match(deniedAudit, /Superadmin only/);
  assert.doesNotMatch(deniedAudit, /rows|filters/, 'no audit data is rendered on the denied branch');
  assert.match(audit, /loadAuditLogPage\(params, auditLogDependencies\(\)\)/);
  assert.doesNotMatch(settings + audit, /notFound\(\)/);
});

test('Table filter covers every audited table, including user_module_access, with readable labels', async () => {
  const { AUDIT_TABLES, AUDIT_TABLE_LABELS, auditTableLabel } = auditModule;
  // Tables audited by the migrations in this branch (base loop + explicit trg_audit_log triggers).
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const audited = new Set();
  for (const name of (await readdir(dir)).filter((file) => file.endsWith('.sql'))) {
    const sql = await readFile(new URL(name, dir), 'utf8');
    for (const match of sql.matchAll(/CREATE TRIGGER \w+\s+AFTER INSERT OR UPDATE ON (?:public\.)?(\w+)\s+FOR EACH ROW EXECUTE FUNCTION (?:public\.)?trg_audit_log\(/g)) {
      audited.add(match[1]);
    }
    const loop = sql.match(/SELECT \* FROM \(VALUES([\s\S]*?)\) AS t\(tbl, keycols\)/);
    if (loop && /trg_audit_log/.test(sql)) for (const [, table] of loop[1].matchAll(/\('(\w+)',/g)) audited.add(table);
  }
  assert.ok(audited.size >= 15, `found ${[...audited]}`);
  for (const table of audited) assert.ok(AUDIT_TABLES.includes(table), `${table} missing from AUDIT_TABLES`);
  // S1-DBA-03 adds the user_module_access audit trigger (20261208120000_s1_dba_03_user_module_access.sql).
  assert.ok(AUDIT_TABLES.includes('user_module_access'));
  assert.equal(AUDIT_TABLES.length, 16);
  assert.deepEqual(Object.keys(AUDIT_TABLE_LABELS).sort(), [...AUDIT_TABLES].sort());
  assert.equal(auditTableLabel('user_module_access'), 'User Module Access');
  assert.equal(auditTableLabel('salesdetail'), 'Sale Details');
  assert.equal(auditTableLabel('unknown_table'), 'unknown_table');

  let captured;
  const result = await loadAuditLogPage({ table: 'user_module_access' }, deps({
    listAuditLog: async (filters) => { captured = filters; return { rows: [], hasNextPage: false }; },
  }));
  assert.equal(result.kind, 'ok');
  assert.equal(captured.table, 'user_module_access');

  const page = await readFile(new URL('../app/erp/settings/audit-log/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /<option key=\{table\} value=\{table\}>\{auditTableLabel\(table\)\}<\/option>/);
  assert.match(page, /\{auditTableLabel\(row\.tableName\)\}/);
});
