import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AUDIT_ACTIONS, AUDIT_TABLES, auditTableLabel, loadAuditLogPage } from '@/lib/audit-log';
import { auditLogDependencies } from '@/lib/audit-log-server';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { ErpShell } from '../../erp-shell';
import { EmptyState, LinkButton, PageHeader, Table, Td, Th, THead, rowClass } from '@/app/ui';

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
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">System Settings / Audit Log</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink">Superadmin only</h1>
          <p className="mt-2 text-sm text-muted">The Audit Log is available to Superadmin accounts only. Your account does not have access to this page.</p>
          <Link href="/erp" className="mt-5 inline-flex button-secondary">Back to Dashboard</Link>
        </section>
      </ErpShell>
    );
  }
  if (result.kind === 'unavailable') return <Unavailable />;
  if (result.kind === 'invalid') {
    return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">{result.message} <Link href="/erp/settings/audit-log" className="font-medium text-primary underline">Clear filters</Link></p></main>;
  }
  if (result.kind !== 'ok') return <Unavailable />;

  const { filters, rows, hasPreviousPage, hasNextPage } = result.data;
  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/settings/audit-log">
      <PageHeader title="Audit Log"
        description="The Stamp on a record shows its latest change. This log shows the full recorded event history without sensitive record payloads."
        breadcrumbs={[{ label: 'System Settings', href: '/erp/settings' }, { label: 'Audit Log' }]} />

        <form aria-label="Filter audit entries" action="/erp/settings/audit-log" method="get" className="grid gap-3 rounded-panel border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-3">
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
            <button type="submit" className="button-primary">Filter</button>
            <LinkButton href="/erp/settings/audit-log" variant="secondary">Clear</LinkButton>
          </div>
        </form>

        {rows.length === 0 ? (
          <EmptyState kind="no-results" title="No audit entries match these filters"
            action={<LinkButton href="/erp/settings/audit-log" variant="secondary">Clear filters</LinkButton>} />
        ) : (
            <Table label="Filtered audit history" minWidth="42rem">
              <THead>
                <tr>
                  <Th>Time (Manila)</Th>
                  <Th>Actor</Th>
                  <Th>Action</Th>
                  <Th>Table</Th>
                  <Th>Record Key</Th>
                </tr>
              </THead>
              <tbody>
                {rows.map((row) => <tr key={row.auditId} className={rowClass()}>
                  <Td className="whitespace-nowrap tabular-nums"><time dateTime={row.actionAt}>{new Intl.DateTimeFormat('en-PH', {
                    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila',
                  }).format(new Date(row.actionAt))}</time></Td>
                  <Td className="break-all" title={row.actorLabel === row.actor ? undefined : row.actor}>{row.actorLabel}</Td>
                  <Td className="whitespace-nowrap">{row.action}</Td>
                  <Td className="whitespace-nowrap" title={row.tableName}>{auditTableLabel(row.tableName)}</Td>
                  <Td className="break-all">{row.recordKey || '—'}</Td>
                </tr>)}
              </tbody>
            </Table>
        )}

        <nav aria-label="Audit log pages" className="mt-4 flex items-center justify-between">
          {hasPreviousPage
            ? <Link href={pageHref(filters, filters.page - 1)} className="text-sm font-medium text-primary underline">Previous</Link>
            : <span />}
          <span className="text-sm text-muted">Page {filters.page}</span>
          {hasNextPage
            ? <Link href={pageHref(filters, filters.page + 1)} className="text-sm font-medium text-primary underline">Next</Link>
            : <span />}
        </nav>
    </ErpShell>
  );
}
