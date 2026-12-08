import Link from 'next/link';
import { redirect } from 'next/navigation';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { buildQuickActions, loadDashboardStats, type DashboardStat } from '@/lib/dashboard';
import { dashboardStatCounter } from '@/lib/dashboard-server';
import { ErpShell } from './erp-shell';

export const dynamic = 'force-dynamic';

const roleMessages: Record<string, string> = {
  superadmin: 'You have full system access. You can manage all modules and assign roles to any user.',
  admin: 'You can manage all modules and user rights, except Superadmin accounts.',
  user: 'You have access to the modules and actions an administrator has granted you.',
};

const numberFormat = new Intl.NumberFormat('en-US');
const amountFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function statValue(stat: DashboardStat) {
  if (stat.value === null) return null;
  return stat.format === 'amount' ? amountFormat.format(Number(stat.value)) : numberFormat.format(Number(stat.value));
}

function StatCard({ stat }: { stat: DashboardStat }) {
  return (
    <div className="rounded-md border border-line bg-surface p-4 shadow-soft">
      <p className="text-sm text-muted">{stat.label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-navy">
        {stat.value === null ? <span className="text-base font-medium text-muted">Unavailable</span> : statValue(stat)}
      </p>
      <p className="mt-1 text-xs text-muted">{stat.detail}</p>
    </div>
  );
}

export default async function ErpPage() {
  const moduleAccess = await loadCurrentErpModules().catch(() => null);
  if (!moduleAccess) redirect('/');

  const stats = moduleAccess.unavailable ? [] : await loadDashboardStats(moduleAccess, dashboardStatCounter(moduleAccess));
  const quickActions = moduleAccess.unavailable ? [] : buildQuickActions(moduleAccess);

  return (
    <ErpShell
      role={moduleAccess.role}
      modules={moduleAccess.modules}
      currentPath="/erp"
      moduleLinksUnavailable={moduleAccess.unavailable}
    >
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · DASHBOARD</p>
      </header>
      <section>
        <h1 className="font-display text-2xl font-bold text-navy sm:text-3xl">Welcome to your workspace</h1>
        <p className="mt-2 text-sm text-muted">{roleMessages[moduleAccess.role] ?? 'Only modules assigned to your account are shown.'}</p>
      </section>

      {moduleAccess.unavailable ? (
        <p role="alert" className="rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">
          Module access could not be loaded. Refresh the page or contact an administrator.
        </p>
      ) : (
        <>
          {stats.length > 0 && (
            <section aria-label="Live statistics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {stats.map((stat) => <StatCard key={stat.key} stat={stat} />)}
            </section>
          )}

          <section aria-labelledby="quick-actions-heading" className="rounded-md border border-line bg-surface p-5 shadow-soft">
            <h2 id="quick-actions-heading" className="font-semibold text-navy">Quick Actions</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {quickActions.map((action) => (
                <li key={action.key}>
                  {action.enabled ? (
                    <Link
                      href={action.href}
                      className="flex min-h-11 items-center rounded-md border border-line bg-cloud px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-teal/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                    >
                      {action.label}
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      title={action.reason}
                      className="flex min-h-11 cursor-not-allowed items-center justify-between gap-2 rounded-md border border-line bg-cloud px-4 py-3 text-sm font-medium text-muted opacity-50"
                    >
                      {action.label}
                      <span className="sr-only">(unavailable: {action.reason})</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {moduleAccess.modules.length === 0 ? (
            <p className="rounded-md border border-line bg-surface px-4 py-5 text-sm text-muted">
              No modules are assigned to your account yet. Contact an administrator.
            </p>
          ) : (
            <section id="modules" aria-label="Available ERP modules" className="grid gap-3 sm:grid-cols-2">
              {moduleAccess.modules.map((module) => (
                <Link
                  key={module.code}
                  href={module.href}
                  className="group rounded-md border border-line bg-surface p-4 shadow-soft transition-colors hover:border-teal/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                >
                  <h2 className="font-semibold text-navy">{module.name}</h2>
                  <p className="mt-1 text-sm text-muted">{module.description}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-teal">
                    Open module <span aria-hidden="true">→</span>
                  </span>
                </Link>
              ))}
            </section>
          )}
        </>
      )}
    </ErpShell>
  );
}
