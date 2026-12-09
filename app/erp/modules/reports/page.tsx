import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CaretRight } from '@phosphor-icons/react/dist/ssr';
import { EmptyState, PageHeader } from '@/app/ui';
import { ErpShell } from '../../erp-shell';
import { loadReportIndex } from '@/lib/reports';
import { reportDependencies } from '@/lib/reports-server';
import { reportCategory, reportCriteriaHint } from './report-groups';

export const dynamic = 'force-dynamic';

function Unavailable() {
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink">
      <section role="alert" className="mx-auto max-w-xl rounded-panel border border-danger/30 bg-surface p-6 shadow-panel">
        <h1 className="text-title text-ink">Reports are unavailable</h1>
        <p className="mt-2 text-sm text-muted">Reports are temporarily unavailable. Refresh or contact an administrator.</p>
        <Link href="/" className="button-link mt-4">Return to sign in</Link>
      </section>
    </main>
  );
}

export default async function ReportsPage() {
  const result = await loadReportIndex(reportDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (result.kind !== 'ok') return <Unavailable />;

  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/reports">
      <PageHeader
        title="Reports"
        description="Read-only reports you can view, print, or save as PDF. Only reports granted to your account are listed; each one checks its right again when opened."
      />

      {result.reports.length === 0 ? (
        <EmptyState
          title="No reports are assigned to this account"
          description="Ask an administrator to grant the report rights you need in User Management."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {result.reports.map((report) => (
            <li key={report.code}>
              <Link href={`/erp/modules/reports/${report.code}`}
                className="group flex h-full items-start gap-3 rounded-panel border border-line bg-surface p-4 shadow-panel transition-colors duration-fast hover:border-primary hover:bg-primary-tint/40">
                <span className="min-w-0 flex-1">
                  <span className="block text-meta text-muted">{reportCategory(report.code)}</span>
                  <span className="mt-1 block font-semibold text-primary group-hover:underline">{report.title}</span>
                  <span className="mt-1 block text-sm text-muted">{report.description}</span>
                  <span className="mt-2 block text-meta text-muted">Criteria: {reportCriteriaHint(report.code)}</span>
                </span>
                <CaretRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ErpShell>
  );
}
