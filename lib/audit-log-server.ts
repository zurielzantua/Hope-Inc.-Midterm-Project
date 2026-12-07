import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { AUDIT_ACTIONS, AUDIT_PAGE_SIZE, auditActorLabel, auditActorPattern, isAuthUserId, type AuditFilters, type AuditLogRow } from '@/lib/audit-log';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

async function requireSuperadmin() {
  const access = await loadCurrentErpModules();
  if (!access || access.unavailable || access.role !== 'superadmin') throw new Error('Only Superadmins may view the audit log');
}

function record(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid audit row');
  return value as Record<string, unknown>;
}

function mapAuditRow(value: unknown): AuditLogRow {
  const row = record(value);
  const auditId = typeof row.audit_id === 'number' && Number.isSafeInteger(row.audit_id) && row.audit_id > 0
    ? String(row.audit_id)
    : typeof row.audit_id === 'string' && /^\d+$/.test(row.audit_id) ? row.audit_id : null;
  if (!auditId || typeof row.table_name !== 'string' ||
      typeof row.action !== 'string' || !AUDIT_ACTIONS.includes(row.action as AuditLogRow['action']) ||
      (row.record_key !== null && typeof row.record_key !== 'string') ||
      typeof row.action_by !== 'string' || typeof row.action_at !== 'string' || !Number.isFinite(Date.parse(row.action_at))) {
    throw new Error('Invalid audit row');
  }
  return {
    auditId,
    tableName: row.table_name,
    action: row.action as AuditLogRow['action'],
    recordKey: row.record_key,
    actor: row.action_by,
    actorLabel: row.action_by,
    actionAt: row.action_at,
  };
}

async function withReadableActors(admin: ReturnType<typeof adminClient>, rows: AuditLogRow[]) {
  const ids = Array.from(new Set(rows.map(({ actor }) => actor).filter(isAuthUserId).map((id) => id.toLowerCase())));
  const emailByAuthId = new Map<string, string>();
  if (ids.length) {
    const { data, error } = await admin.from('app_user').select('auth_user_id,email').in('auth_user_id', ids);
    if (error || !Array.isArray(data)) throw error ?? new Error('Audit actors are unavailable');
    for (const value of data) {
      const user = record(value);
      if (typeof user.auth_user_id === 'string' && typeof user.email === 'string') {
        emailByAuthId.set(user.auth_user_id.toLowerCase(), user.email);
      }
    }
  }
  return rows.map((row) => ({ ...row, actorLabel: auditActorLabel(row.actor, emailByAuthId) }));
}

function nextDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function auditLogDependencies() {
  return {
    async getActor() {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Audit access is unavailable');
      return access;
    },
    async listAuditLog(filters: AuditFilters) {
      await requireSuperadmin();
      // Do not select old_values/new_values; they can contain sensitive record fields.
      const admin = adminClient();
      let query = admin.from('audit_log_superadmin')
        .select('audit_id,table_name,action,record_key,action_by,action_at');
      if (filters.actor.trim()) query = query.ilike('action_by', auditActorPattern(filters.actor));
      if (filters.action) query = query.eq('action', filters.action);
      if (filters.table) query = query.eq('table_name', filters.table);
      if (filters.recordKey) query = query.eq('record_key', filters.recordKey);
      if (filters.from) query = query.gte('action_at', `${filters.from}T00:00:00+08:00`);
      if (filters.to) query = query.lt('action_at', `${nextDate(filters.to)}T00:00:00+08:00`);
      const start = (filters.page - 1) * AUDIT_PAGE_SIZE;
      const { data, error } = await query.order('action_at', { ascending: false })
        .order('audit_id', { ascending: false }).range(start, start + AUDIT_PAGE_SIZE);
      if (error || !Array.isArray(data)) throw error ?? new Error('Audit rows are unavailable');
      const mapped = data.map(mapAuditRow);
      const rows = await withReadableActors(admin, mapped.slice(0, AUDIT_PAGE_SIZE));
      return { rows, hasNextPage: mapped.length > AUDIT_PAGE_SIZE };
    },
  };
}
