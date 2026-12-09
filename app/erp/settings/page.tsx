import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canAccessSystemSettings } from '@/lib/auth/erp-modules';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { ErpShell } from '../erp-shell';
import { LinkButton, PageHeader, Panel } from '@/app/ui';

export const dynamic = 'force-dynamic';

export default async function SystemSettingsPage() {
  const moduleAccess = await loadCurrentErpModules().catch(() => null);
  if (!moduleAccess) redirect('/');
  // Server-side gate: non-Superadmins get an explanation page and none of the settings content.
  if (!canAccessSystemSettings(moduleAccess.role)) {
    return (
      <ErpShell role={moduleAccess.role} modules={moduleAccess.modules} currentPath="/erp/settings" moduleLinksUnavailable={moduleAccess.unavailable}>
        <section role="alert" className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">System Settings</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink">Superadmin only</h1>
          <p className="mt-2 text-sm text-muted">System Settings and the Audit Log are available to Superadmin accounts only. Your account does not have access to this page.</p>
          <Link href="/erp" className="mt-5 inline-flex button-secondary">Back to Dashboard</Link>
        </section>
      </ErpShell>
    );
  }

  return (
    <ErpShell role={moduleAccess.role} modules={moduleAccess.modules} currentPath="/erp/settings" moduleLinksUnavailable={moduleAccess.unavailable}>
      <PageHeader title="System Settings" description="System administration is available to Superadmins only." />
      <Panel aria-labelledby="audit-link-heading">
        <h2 id="audit-link-heading" className="text-section">Audit Log</h2>
        <p className="mt-1 text-sm text-muted">Review who added, edited, deleted or restored records, and when.</p>
        <LinkButton href="/erp/settings/audit-log" className="mt-4">Open Audit Log</LinkButton>
      </Panel>
    </ErpShell>
  );
}
