import type { ErpModule } from '@/lib/auth/erp-modules';

type AuditActor = { role: string; unavailable: boolean; modules: ErpModule[] };

export const AUDIT_ACTIONS = ['ADD', 'EDIT', 'DELETE', 'RESTORE'] as const;
export type AuditAction = typeof AUDIT_ACTIONS[number];
// Every table with a trg_audit_log trigger: the ten business tables (base audit migration),
// the account tables (accounts/permissions migration) and user_module_access (S1-DBA-03).
export const AUDIT_TABLES = [
  'employee', 'department', 'job', 'jobhistory', 'customer', 'sales', 'salesdetail', 'product', 'payment', 'pricehist',
  'role', 'module', 'right_catalog', 'app_user', 'user_permission', 'user_module_access',
] as const;
export type AuditTable = typeof AUDIT_TABLES[number];

/** Readable names for the Table filter and column. */
export const AUDIT_TABLE_LABELS: Record<AuditTable, string> = {
  employee: 'Employees',
  department: 'Departments',
  job: 'Jobs',
  jobhistory: 'Job History',
  customer: 'Customers',
  sales: 'Sales',
  salesdetail: 'Sale Details',
  product: 'Products',
  payment: 'Payments',
  pricehist: 'Price History',
  role: 'Roles',
  module: 'Modules',
  right_catalog: 'Rights Catalogue',
  app_user: 'User Accounts',
  user_permission: 'User Rights',
  user_module_access: 'User Module Access',
};

export function auditTableLabel(table: string) {
  return Object.hasOwn(AUDIT_TABLE_LABELS, table) ? AUDIT_TABLE_LABELS[table as AuditTable] : table;
}

export const AUDIT_PAGE_SIZE = 50;
const MAX_PAGE = 10000;
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

export type AuditLogRow = {
  auditId: string;
  tableName: string;
  action: AuditAction;
  recordKey: string | null;
  actor: string;
  actorLabel: string;
  actionAt: string;
};
export type AuditFilters = { actor: string; action: AuditAction | ''; table: string; recordKey: string; from: string; to: string; page: number };
export type AuditPageData = { filters: AuditFilters; rows: AuditLogRow[]; hasPreviousPage: boolean; hasNextPage: boolean };

const AUTH_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAuthUserId(value: string) {
  return AUTH_UUID.test(value);
}

// Readable identity for the Actor column. New rows already store the user's email
// (S1-DBA-06 audit actor contract); older rows may hold the bare auth uuid, which is
// resolved through app_user. System writes read "System (<role>)".
// Case-insensitive "contains" pattern for the Actor filter. LIKE wildcards typed by
// the user (% and _) and the escape character are matched literally. PostgREST
// also treats * as %, so a typed * becomes _ (exactly one character, which
// still matches a literal *) instead of matching anything.
export function auditActorPattern(value: string) {
  const escaped = value.trim().replace(/[\\%_]/g, (character) => `\\${character}`).replace(/\*/g, '_');
  return `%${escaped}%`;
}

export function auditActorLabel(actor: string, emailByAuthId: ReadonlyMap<string, string>) {
  if (isAuthUserId(actor)) return emailByAuthId.get(actor.toLowerCase()) ?? `Unknown user (${actor})`;
  if (actor.startsWith('system:')) return `System (${actor.slice('system:'.length) || 'unknown'})`;
  return actor;
}

type Dependencies = {
  getActor: () => Promise<AuditActor | null>;
  listAuditLog: (filters: AuditFilters) => Promise<{ rows: AuditLogRow[]; hasNextPage: boolean }>;
};

type AuditLogResult =
  | { kind: 'ok'; access: { role: 'superadmin'; modules: ErpModule[] }; data: AuditPageData }
  | { kind: 'invalid'; message: string }
  | { kind: 'unauthenticated' | 'forbidden' | 'unavailable' };

function single(value: unknown) {
  if (value === undefined) return { ok: true as const, value: '' };
  if (typeof value !== 'string') return { ok: false as const, value: '' };
  return { ok: true as const, value: value.trim() };
}

function validAuditDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function parseFilters(params: Record<string, unknown>): { filters?: AuditFilters; message?: string } {
  const raw = Object.fromEntries(['actor', 'action', 'table', 'recordKey', 'from', 'to', 'page'].map((key) => [key, single(params[key])]));
  if (Object.values(raw).some((entry) => !entry.ok)) return { message: 'Each audit filter may appear only once.' };
  const actor = raw.actor.value;
  const actionValue = raw.action.value;
  const tableValue = raw.table.value;
  const recordKey = raw.recordKey.value;
  const from = raw.from.value;
  const to = raw.to.value;
  const pageValue = raw.page.value;
  if (actor.length > 50 || /[\u0000-\u001f\u007f]/.test(actor)) return { message: 'Actor filter must be 50 characters or fewer.' };
  if (recordKey.length > 60 || /[\u0000-\u001f\u007f]/.test(recordKey)) return { message: 'Record Key filter must be 60 characters or fewer.' };
  if (actionValue && actionValue !== 'all' && !AUDIT_ACTIONS.includes(actionValue as AuditAction)) {
    return { message: 'Choose a valid audit action.' };
  }
  if (tableValue && tableValue !== 'all' && !AUDIT_TABLES.includes(tableValue as AuditTable)) {
    return { message: 'Choose a valid audit table.' };
  }
  if ((from && !validAuditDate(from)) || (to && !validAuditDate(to)) || (from && to && from > to)) {
    return { message: 'Choose a valid audit date range.' };
  }
  let page = 1;
  if (pageValue) {
    if (!/^\d{1,5}$/.test(pageValue)) return { message: 'Choose a valid audit page.' };
    page = Number(pageValue);
    if (!Number.isSafeInteger(page) || page < 1 || page > MAX_PAGE) return { message: 'Choose a valid audit page.' };
  }
  return {
    filters: {
      actor,
      action: actionValue === 'all' ? '' : actionValue as AuditAction,
      table: tableValue === 'all' ? '' : tableValue,
      recordKey,
      from,
      to,
      page,
    },
  };
}

export async function loadAuditLogPage(params: Record<string, unknown>, deps: Dependencies): Promise<AuditLogResult> {
  let actor: AuditActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  if (actor.role !== 'superadmin') return { kind: 'forbidden' };
  const parsed = parseFilters(params);
  if (!parsed.filters) return { kind: 'invalid', message: parsed.message ?? 'Choose valid audit filters.' };
  try {
    const result = await deps.listAuditLog(parsed.filters);
    return {
      kind: 'ok',
      access: { role: 'superadmin', modules: actor.modules },
      data: {
        filters: parsed.filters,
        rows: result.rows,
        hasPreviousPage: parsed.filters.page > 1,
        hasNextPage: result.hasNextPage,
      },
    };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function handleAuditLogRequest(request: Request, deps: Dependencies) {
  let searchParams: URLSearchParams;
  try { searchParams = new URL(request.url).searchParams; }
  catch { return json(400, { error: 'Enter valid audit filters.' }); }
  const params: Record<string, unknown> = {};
  for (const key of ['actor', 'action', 'table', 'recordKey', 'from', 'to', 'page']) {
    const values = searchParams.getAll(key);
    if (values.length) params[key] = values.length === 1 ? values[0] : values;
  }
  const result = await loadAuditLogPage(params, deps);
  if (result.kind === 'unauthenticated') return json(401, { error: 'Sign in to continue.' });
  if (result.kind === 'forbidden') return json(403, { error: 'Only Superadmins may view the audit log.' });
  if (result.kind === 'invalid') return json(400, { error: result.message });
  if (result.kind === 'unavailable') return json(503, { error: 'Audit log is temporarily unavailable.' });
  if (result.kind !== 'ok') return json(503, { error: 'Audit log is temporarily unavailable.' });
  return json(200, result.data);
}
