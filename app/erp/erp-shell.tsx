import Link from 'next/link';
import { canAccessSystemSettings, canAccessUserManagement, roleLabel, type ErpModule } from '@/lib/auth/erp-modules';
import { loadSignedInUser } from '@/lib/auth/signed-in-user-server';
import { LogoutButton } from './logout-button';

type ErpShellProps = {
  role: string;
  modules: readonly ErpModule[];
  currentPath: string;
  moduleLinksUnavailable?: boolean;
  children: React.ReactNode;
};

function navigationLink(href: string, label: string, currentPath: string) {
  const current = href === currentPath;
  return (
    <Link
      key={href}
      href={href}
      aria-current={current ? 'page' : undefined}
      className={`flex min-h-10 items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze ${current ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}
    >
      {label}
    </Link>
  );
}

function sectionHeading(label: string) {
  return <p className="w-full px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-white/55">{label}</p>;
}

export async function ErpShell({ role, modules, currentPath, moduleLinksUnavailable = false, children }: ErpShellProps) {
  // Prototype: the sidebar footer shows the signed-in person and the top bar a role badge.
  const signedInUser = await loadSignedInUser();
  const showUserManagement = canAccessUserManagement(role);
  const showSystemSettings = canAccessSystemSettings(role);
  return (
    <main className="min-h-screen bg-cloud px-4 py-5 text-ink sm:px-6 lg:px-8 print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start print:block print:max-w-none">
        <aside className="rounded-md bg-navy p-4 text-white shadow-soft lg:sticky lg:top-5 lg:min-h-[calc(100vh-2.5rem)] print:hidden">
          <Link href="/erp" className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze">
            <span className="block text-sm font-bold">HOPE, INC.</span>
            <span className="block text-xs text-white/65">ERP SYSTEM</span>
          </Link>
          <nav aria-label="ERP navigation" className="mt-5 flex flex-wrap items-center gap-1 lg:flex-col lg:items-stretch">
            {navigationLink('/erp', 'Dashboard', currentPath)}
            {sectionHeading('Modules')}
            {modules.map((module) => navigationLink(module.href, module.name, currentPath))}
            {moduleLinksUnavailable && <p role="alert" className="w-full px-3 py-2 text-xs text-white/70">Module access is temporarily unavailable.</p>}
            {!moduleLinksUnavailable && modules.length === 0 && <p className="w-full px-3 py-2 text-xs text-white/70">No modules assigned.</p>}
            {(showUserManagement || showSystemSettings) && sectionHeading('Administration')}
            {showUserManagement && navigationLink('/erp/users', 'User Management', currentPath)}
            {showSystemSettings && navigationLink('/erp/settings', 'System Settings', currentPath)}
          </nav>
          <div className="mt-5 space-y-3 border-t border-white/10 pt-4 lg:absolute lg:bottom-4 lg:left-4 lg:right-4">
            {signedInUser && (
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-bold text-white">{signedInUser.initial}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{signedInUser.name}</p>
                  <p className="truncate text-xs text-white/65">{roleLabel(role)}</p>
                </div>
              </div>
            )}
            <LogoutButton />
          </div>
        </aside>
        <div className="min-w-0 space-y-5 print:space-y-0">
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 rounded-md border border-line bg-surface px-4 py-2 text-sm shadow-soft print:hidden" role="group" aria-label="Signed-in account">
            {signedInUser && (
              <p className="min-w-0 text-ink">
                <span className="font-semibold">{signedInUser.name}</span>
                {signedInUser.email && <span className="text-muted"> · {signedInUser.email}</span>}
              </p>
            )}
            <span className="rounded-full bg-navy px-3 py-0.5 text-xs font-semibold text-white">{roleLabel(role)}</span>
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
