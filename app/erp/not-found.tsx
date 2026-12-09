import Link from 'next/link';
import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { ErpShell } from './erp-shell';

// Shown for every notFound() inside /erp: a module or page the account cannot open,
// and a record that does not exist. Both use the same wording so the page never
// reveals whether a record exists.
const ERP_NOT_AVAILABLE_TITLE = "This page isn't available for your account";
const ERP_NOT_AVAILABLE_TEXT = 'It may not exist, or your account may not have access to it. Ask an Administrator if you need this module.';

function message() {
  return (
    <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
      <h1 className="font-display text-2xl font-bold text-navy">{ERP_NOT_AVAILABLE_TITLE}</h1>
      <p className="mt-2 text-sm text-muted">{ERP_NOT_AVAILABLE_TEXT}</p>
      <Link
        href="/erp"
        className="mt-5 inline-flex min-h-10 items-center rounded-md bg-navy px-4 text-sm font-semibold text-white hover:bg-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze"
      >
        Back to Dashboard
      </Link>
    </section>
  );
}

export default async function ErpNotFound() {
  const moduleAccess = await loadCurrentErpModules().catch(() => null);
  if (!moduleAccess) {
    return (
      <main className="min-h-screen bg-cloud px-4 py-5 text-ink sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">{message()}</div>
      </main>
    );
  }

  return (
    <ErpShell role={moduleAccess.role} modules={moduleAccess.modules} currentPath="" moduleLinksUnavailable={moduleAccess.unavailable}>
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · PAGE NOT AVAILABLE</p>
      </header>
      {message()}
    </ErpShell>
  );
}
