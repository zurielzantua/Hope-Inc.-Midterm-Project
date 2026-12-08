import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AUDIT_ACTIONS, AUDIT_TABLES, auditTableLabel, loadAuditLogPage } from '@/lib/audit-log';
import { auditLogDependencies } from '@/lib/audit-log-server';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { ErpShell } from '../../erp-shell';

export const dynamic = 'force-dynamic';

type AuditLogPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Audit log is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

function pageHref(filters: { actor: string; action: string; table: string; recordKey: string; from: string; to: string }, page: number) {
  const params = new URLSearchParams();
  if (filters.actor) params.set('actor', filters.actor);
  if (filters.action) params.set('action', filters.action);
  if (filters.table) params.set('table', filters.table);
  if (filters.recordKey) params.set('recordKey', filters.recordKey);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  params.set('page', String(page));
  return `/erp/settings/audit-log?${params.toString()}`;
}

export default async function AuditLogPage({ searchParams }: AuditLogPageProps) {
  const params = await searchParams;
  const result = await loadAuditLogPage(params, auditLogDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') {
    // loadAuditLogPage already refused the data; only the shell needs the caller's own navigation.
    const access = await loadCurrentErpModules().catch(() => null);
    if (!access) redirect('/');
    return (
      <ErpShell role={access.role} modules={access.modules} currentPath="/erp/settings" moduleLinksUnavailable={access.unavailable}>
        <section role="alert" className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal">System Settings / Audit Log</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy">Superadmin only</h1>
          <p className="mt-2 text-sm text-muted">The Audit Log is available to Superadmin accounts only. Your account does not have access to this page.</p>
          <Link href="/erp" className="mt-5 inline-flex button-secondary">Back to Dashboard</Link>
        </section>
      </ErpShell>
    );
  }
  if (result.kind === 'unavailable') return <Unavailable />;
  if (result.kind === 'invalid') {
    return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">{result.message} <Link href="/erp/settings/audit-log" className="font-medium text-teal underline">Clear filters</Link></p></main>;
  }
  if (result.kind !== 'ok') return <Unavailable />;

  const { filters, rows, hasPreviousPage, hasNextPage } = result.data;
  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/settings">
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · SYSTEM SETTINGS</p>
      </header>
      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal">System Settings / Audit Log</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Audit Log</h1>
            <p className="mt-2 text-sm text-muted">Read-only audit summaries. Sensitive record payloads are not shown.</p>
          </div>
          <Link href="/erp/settings" className="button-secondary">System Settings</Link>
        </div>

        <form action="/erp/settings/audit-log" method="get" className="mt-5 grid gap-3 rounded-md border border-line bg-cloud p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="audit-actor" className="mb-1 block text-sm font-medium text-ink">Actor</label>
            <input id="audit-actor" name="actor" type="search" maxLength={50} defaultValue={filters.actor} placeholder="Part of an email" className="form-input" />
          </div>
          <div>
            <label htmlFor="audit-action" className="mb-1 block text-sm font-medium text-ink">Action</label>
            <select id="audit-action" name="action" defaultValue={filters.action || 'all'} className="form-input">
              <option value="all">All actions</option>
              {AUDIT_ACTIONS.map((action) => <option key={action} value={action}>{action}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="audit-table" className="mb-1 block text-sm font-medium text-ink">Table</label>
            <select id="audit-table" name="table" defaultValue={filters.table || 'all'} className="form-input">
              <option value="all">All tables</option>
              {AUDIT_TABLES.map((table) => <option key={table} value={table}>{auditTableLabel(table)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="audit-record-key" className="mb-1 block text-sm font-medium text-ink">Record Key</label>
            <input id="audit-record-key" name="recordKey" type="search" maxLength={60} defaultValue={filters.recordKey} className="form-input" />
          </div>
          <div>
            <label htmlFor="audit-from" className="mb-1 block text-sm font-medium text-ink">From (Manila date)</label>
            <input id="audit-from" name="from" type="date" defaultValue={filters.from} className="form-input" />
          </div>
          <div>
            <label htmlFor="audit-to" className="mb-1 block text-sm font-medium text-ink">To (Manila date)</label>
            <input id="audit-to" name="to" type="date" defaultValue={filters.to} className="form-input" />
          </div>
          <div className="flex items-end gap-3">
            <button type="submit" className="min-h-11 rounded-md bg-teal px-4 text-sm font-semibold text-white hover:bg-teal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze">Filter</button>
            <Link href="/erp/settings/audit-log" className="text-sm font-medium text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Clear</Link>
          </div>
        </form>

        {rows.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No audit entries match these filters.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
              <caption className="sr-only">Filtered audit history</caption>
              <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Time (Manila)</th>
                  <th scope="col" className="px-4 py-3">Actor</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                  <th scope="col" className="px-4 py-3">Table</th>
                  <th scope="col" className="px-4 py-3">Record Key</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => <tr key={row.auditId} className="border-t border-line bg-surface text-ink">
                  <td className="whitespace-nowrap px-4 py-3">{new Intl.DateTimeFormat('en-PH', {
                    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila',
                  }).format(new Date(row.actionAt))}</td>
                  <td className="px-4 py-3" title={row.actorLabel === row.actor ? undefined : row.actor}>{row.actorLabel}</td>
                  <td className="whitespace-nowrap px-4 py-3">{row.action}</td>
                  <td className="whitespace-nowrap px-4 py-3" title={row.tableName}>{auditTableLabel(row.tableName)}</td>
                  <td className="break-all px-4 py-3">{row.recordKey || '—'}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}

        <nav aria-label="Audit log pages" className="mt-4 flex items-center justify-between">
          {hasPreviousPage
            ? <Link href={pageHref(filters, filters.page - 1)} className="text-sm font-medium text-teal underline">Previous</Link>
            : <span />}
          <span className="text-sm text-muted">Page {filters.page}</span>
          {hasNextPage
            ? <Link href={pageHref(filters, filters.page + 1)} className="text-sm font-medium text-teal underline">Next</Link>
            : <span />}
        </nav>
      </section>
    </ErpShell>
  );
}
