import Link from 'next/link';
import {
  Briefcase, Buildings, ChartBar, ClockCounterClockwise, GearSix, IdentificationBadge, Package, Receipt,
  SquaresFour, User, UserGear, Users,
} from '@phosphor-icons/react/dist/ssr';
import { canAccessSystemSettings, canAccessUserManagement, roleLabel, type ErpModule } from '@/lib/auth/erp-modules';
import { loadSignedInUser } from '@/lib/auth/signed-in-user-server';
import { LogoutButton } from './logout-button';
import { CONTENT_ID, DrawerCloseButton, MenuButton, ShellFrame, SIDEBAR_ID, SidebarLink } from './shell-frame';

type ErpShellProps = {
  role: string;
  modules: readonly ErpModule[];
  currentPath: string;
  moduleLinksUnavailable?: boolean;
  children: React.ReactNode;
};

const icon = (Icon: typeof Users) => <Icon size={20} aria-hidden="true" className="shrink-0" />;

// Short sidebar labels for the module codes the server grants (lib/auth/erp-modules.ts).
const MODULE_NAV: Record<string, { label: string; icon: typeof Users }> = {
  customer: { label: 'Customers', icon: Users },
  product: { label: 'Products', icon: Package },
  human_resources: { label: 'Human Resources', icon: IdentificationBadge },
  sales: { label: 'Sales', icon: Receipt },
  reports: { label: 'Reports', icon: ChartBar },
};

const HR_SECTIONS = [
  { href: '/erp/modules/human-resources/employees', label: 'Employees', icon: User },
  { href: '/erp/modules/human-resources/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/erp/modules/human-resources/departments', label: 'Departments', icon: Buildings },
] as const;

function pageContext(currentPath: string, modules: readonly ErpModule[]) {
  if (currentPath === '/erp') return 'Overview';
  if (currentPath === '/erp/users') return 'User Management';
  if (currentPath === '/erp/settings') return 'System Settings';
  if (currentPath === '/erp/settings/audit-log') return 'Audit Log';
  const module = modules.find(({ href }) => href === currentPath);
  return module ? (MODULE_NAV[module.code]?.label ?? module.name) : 'HOPE ERP';
}

function groupHeading(label: string) {
  return <p className="px-3 pb-1 pt-5 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-bronze">{label}</p>;
}

export async function ErpShell({ role, modules, currentPath, moduleLinksUnavailable = false, children }: ErpShellProps) {
  // The sidebar is built only from the modules and role the server already resolved for this user.
  const signedInUser = await loadSignedInUser();
  const showUserManagement = canAccessUserManagement(role);
  const showSystemSettings = canAccessSystemSettings(role);
  const context = pageContext(currentPath, modules);
  return (
    <ShellFrame>
      <a href="#main-content"
        className="sr-only z-50 rounded-control bg-surface px-4 py-2 text-sm font-semibold text-primary shadow-overlay focus:not-sr-only focus:fixed focus:left-3 focus:top-3 print:hidden">
        Skip to main content
      </a>
      <aside className="fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-nav text-white transition-transform duration-base max-lg:invisible max-lg:-translate-x-full max-lg:shadow-overlay max-lg:group-data-[nav-open=true]/shell:visible max-lg:group-data-[nav-open=true]/shell:translate-x-0 print:hidden" id={SIDEBAR_ID} aria-label="Sidebar">
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4">
          <Link href="/erp" className="flex items-center gap-2 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nav-focus">
            <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-control border border-teal/50 bg-teal/15 text-sm font-bold text-white shadow-[0_0_18px_rgb(11_110_117_/_0.28)]">H</span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">Hope, Inc.</span>
              <span className="block font-mono text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-nav-muted">ERP System</span>
            </span>
          </Link>
          <DrawerCloseButton />
        </div>
        <nav aria-label="ERP navigation" className="flex-1 overflow-y-auto px-3 pb-4">
          {groupHeading('Workspace')}
          <ul className="space-y-0.5">
            <li><SidebarLink href="/erp" currentPath={currentPath} exact icon={icon(SquaresFour)}>Overview</SidebarLink></li>
            {modules.map((module) => {
              const nav = MODULE_NAV[module.code];
              const isHr = module.code === 'human_resources';
              return (
                <li key={module.href}>
                  <SidebarLink href={module.href} currentPath={currentPath} parent={isHr} icon={icon(nav?.icon ?? SquaresFour)}>{nav?.label ?? module.name}</SidebarLink>
                  {isHr && (
                    <ul aria-label="Human Resources sections" className="mt-0.5 space-y-0.5">
                      {HR_SECTIONS.map((section) => (
                        <li key={section.href}>
                          <SidebarLink href={section.href} currentPath={currentPath} level={1}>{section.label}</SidebarLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          {moduleLinksUnavailable && <p role="alert" className="px-3 py-2 text-xs text-nav-muted">Module access is temporarily unavailable.</p>}
          {!moduleLinksUnavailable && modules.length === 0 && <p className="px-3 py-2 text-xs text-nav-muted">No modules assigned.</p>}
          {(showUserManagement || showSystemSettings) && groupHeading('Administration')}
          {(showUserManagement || showSystemSettings) && (
            <ul className="space-y-0.5">
              {showUserManagement && <li><SidebarLink href="/erp/users" currentPath={currentPath} icon={icon(UserGear)}>User Management</SidebarLink></li>}
              {showSystemSettings && <li><SidebarLink href="/erp/settings/audit-log" currentPath={currentPath} icon={icon(ClockCounterClockwise)}>Audit Log</SidebarLink></li>}
              {showSystemSettings && <li><SidebarLink href="/erp/settings" currentPath={currentPath} exact icon={icon(GearSix)}>System Settings</SidebarLink></li>}
            </ul>
          )}
        </nav>
        {signedInUser && (
          <div className="flex shrink-0 items-center gap-3 border-t border-white/10 px-4 py-3">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-nav-active text-sm font-semibold text-white">{signedInUser.initial}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{signedInUser.name}</p>
              <p className="truncate text-xs text-nav-muted">{roleLabel(role)}</p>
            </div>
          </div>
        )}
      </aside>

      <div id={CONTENT_ID} className="flex min-h-screen min-w-0 flex-col lg:pl-60 print:block print:min-h-0 print:pl-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6 lg:px-8 print:hidden">
          <MenuButton />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{context}</p>
          <div className="flex min-w-0 items-center gap-x-3 text-sm" role="group" aria-label="Signed-in account">
            {signedInUser && (
              <p className="hidden min-w-0 truncate text-ink md:block">
                <span className="font-medium">{signedInUser.name}</span>
                {signedInUser.email && <span className="text-muted"> · {signedInUser.email}</span>}
              </p>
            )}
            <span className="shrink-0 whitespace-nowrap rounded-full bg-primary-tint px-2.5 py-0.5 text-xs font-semibold text-primary">{roleLabel(role)}</span>
          </div>
          <LogoutButton />
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[90rem] flex-1 space-y-5 px-4 py-5 focus:outline-none sm:px-6 lg:px-8 lg:py-6 print:max-w-none print:space-y-0 print:p-0">
          {children}
        </main>
      </div>
    </ShellFrame>
  );
}
