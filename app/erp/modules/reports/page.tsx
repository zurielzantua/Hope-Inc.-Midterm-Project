import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../erp-shell';
import { loadReportIndex } from '@/lib/reports';
import { reportDependencies } from '@/lib/reports-server';

export const dynamic = 'force-dynamic';

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Reports are temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function ReportsPage() {
  const result = await loadReportIndex(reportDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (result.kind !== 'ok') return <Unavailable />;

  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/reports">
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · REPORTS</p>
      </header>
      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">Reports</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Read-only Reports</h1>
        <p className="mt-2 text-sm text-muted">Only reports granted to your account are listed. Each report checks its right again when opened.</p>
        {result.reports.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No Reports are assigned to this account.</p>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {result.reports.map((report) => <li key={report.code}>
              <Link href={`/erp/modules/reports/${report.code}`} className="block rounded-md border border-line bg-cloud p-4 hover:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">
                <h2 className="font-semibold text-navy">{report.title}</h2>
                <p className="mt-1 text-sm text-muted">{report.description}</p>
              </Link>
            </li>)}
          </ul>
        )}
      </section>
    </ErpShell>
  );
}
