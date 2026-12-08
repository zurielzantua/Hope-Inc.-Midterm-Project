import Link from 'next/link';
import { redirect } from 'next/navigation';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { buildQuickActions, loadDashboardStats, type DashboardStat } from '@/lib/dashboard';
import { dashboardStatCounter } from '@/lib/dashboard-server';
import { ErpShell } from './erp-shell';
import { EmptyState, LinkButton, Notice, PageHeader, Panel } from '@/app/ui';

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
    <div className="rounded-panel border border-line bg-surface p-4 shadow-panel">
      <p className="text-sm text-muted">{stat.label}</p>
      <p className="mt-1 break-words text-xl font-semibold tabular-nums text-ink sm:text-title">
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
      <PageHeader title="Overview" description={roleMessages[moduleAccess.role] ?? 'Only modules assigned to your account are shown.'} />

      {moduleAccess.unavailable ? (
        <Notice tone="error">
          Module access could not be loaded. Refresh the page or contact an administrator.
        </Notice>
      ) : (
        <>
          {stats.length > 0 && (
            <section aria-label="Live statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {stats.map((stat) => <StatCard key={stat.key} stat={stat} />)}
            </section>
          )}

          {quickActions.length > 0 && <Panel aria-labelledby="quick-actions-heading">
            <h2 id="quick-actions-heading" className="text-section text-ink">Quick Actions</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {quickActions.map((action) => (
                <li key={action.key}>
                  {action.enabled ? <LinkButton href={action.href} variant="secondary">{action.label}</LinkButton> : (
                    <span aria-disabled="true" className="inline-flex min-h-10 items-center gap-2 rounded-control border border-line bg-subtle px-3 text-sm text-muted">
                      {action.label}<span className="text-meta">· {action.reason}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Panel>}

          {moduleAccess.modules.length === 0 ? (
            <EmptyState title="No modules are assigned" description="Contact an administrator to request workspace access." />
          ) : (
            <section id="modules" aria-label="Available ERP modules" className="grid gap-3 sm:grid-cols-2">
              {moduleAccess.modules.map((module) => (
                <Link
                  key={module.code}
                  href={module.href}
                  className="rounded-panel border border-line bg-surface p-4 shadow-panel transition-colors hover:border-primary"
                >
                  <h2 className="font-semibold text-ink">{module.name}</h2>
                  <p className="mt-1 text-sm text-muted">{module.description}</p>
                  <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">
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
