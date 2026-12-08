import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canAccessSystemSettings } from '@/lib/auth/erp-modules';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { ErpShell } from '../erp-shell';

export const dynamic = 'force-dynamic';

export default async function SystemSettingsPage() {
  const moduleAccess = await loadCurrentErpModules().catch(() => null);
  if (!moduleAccess) redirect('/');
  // Server-side gate: non-Superadmins get an explanation page and none of the settings content.
  if (!canAccessSystemSettings(moduleAccess.role)) {
    return (
      <ErpShell role={moduleAccess.role} modules={moduleAccess.modules} currentPath="/erp/settings" moduleLinksUnavailable={moduleAccess.unavailable}>
        <section role="alert" className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal">System Settings</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy">Superadmin only</h1>
          <p className="mt-2 text-sm text-muted">System Settings and the Audit Log are available to Superadmin accounts only. Your account does not have access to this page.</p>
          <Link href="/erp" className="mt-5 inline-flex button-secondary">Back to Dashboard</Link>
        </section>
      </ErpShell>
    );
  }

  return (
    <ErpShell role={moduleAccess.role} modules={moduleAccess.modules} currentPath="/erp/settings" moduleLinksUnavailable={moduleAccess.unavailable}>
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · SYSTEM SETTINGS</p>
      </header>
      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <h1 className="font-display text-2xl font-bold text-navy">System Settings</h1>
        <p className="mt-2 text-sm text-muted">System Settings are available to Superadmins only. Use the Audit Log to review who added, edited, deleted or restored records, and when.</p>
        <Link href="/erp/settings/audit-log" className="mt-5 inline-flex button-primary">Open Audit Log</Link>
      </section>
    </ErpShell>
  );
}
