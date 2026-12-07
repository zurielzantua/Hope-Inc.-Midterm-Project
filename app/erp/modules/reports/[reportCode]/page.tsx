import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../erp-shell';
import { loadReportPage } from '@/lib/reports';
import { reportDependencies } from '@/lib/reports-server';
import { ReportPrintActions } from '../print-button';

export const dynamic = 'force-dynamic';

type ReportPageProps = {
  params: Promise<{ reportCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Report data is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function ReportPage({ params, searchParams }: ReportPageProps) {
  const [{ reportCode }, query] = await Promise.all([params, searchParams]);
  const result = await loadReportPage(reportCode, {
    employee: query.employee, from: query.from, to: query.to, topN: query.topN,
  }, reportDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;
  if (result.kind === 'invalid') {
    return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">{result.message} <Link href={`/erp/modules/reports/${reportCode}`} className="font-medium text-teal underline">Choose again</Link></p></main>;
  }

  if (result.kind === 'select_employee') {
    return (
      <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/reports">
        <Link href="/erp/modules/reports" className="text-sm font-medium text-teal underline">← Reports</Link>
        <section className="mt-4 rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal">Reports</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy">{result.title}</h1>
          {result.employees.length === 0 ? (
            <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No Employees are available for this report.</p>
          ) : (
            <form action={`/erp/modules/reports/${reportCode}`} method="get" className="mt-5 max-w-xl space-y-4">
              <div>
                <label htmlFor="report-employee" className="mb-1 block text-sm font-medium text-ink">Employee *</label>
                <select id="report-employee" name="employee" required defaultValue="" className="form-input">
                  <option value="" disabled>Select an Employee</option>
                  {result.employees.map((employee) => <option key={employee.employeeNo} value={employee.employeeNo}>
                    {employee.employeeNo} · {employee.name}
                  </option>)}
                </select>
              </div>
              <button type="submit" className="button-primary">View Report</button>
            </form>
          )}
        </section>
      </ErpShell>
    );
  }
  if (result.kind === 'select_filters') {
    return (
      <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/reports">
        <Link href="/erp/modules/reports" className="text-sm font-medium text-teal underline">← Reports</Link>
        <section className="mt-4 rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal">Reports</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy">{result.title}</h1>
          <form action={`/erp/modules/reports/${reportCode}`} method="get" className="mt-5 grid max-w-3xl gap-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label htmlFor="report-from" className="mb-1 block text-sm font-medium text-ink">From *</label>
              <input id="report-from" name="from" type="date" required defaultValue={result.filters.from} className="form-input" />
            </div>
            <div>
              <label htmlFor="report-to" className="mb-1 block text-sm font-medium text-ink">To *</label>
              <input id="report-to" name="to" type="date" required defaultValue={result.filters.to} className="form-input" />
            </div>
            <div>
              <label htmlFor="report-top-n" className="mb-1 block text-sm font-medium text-ink">Top N (1–100) *</label>
              <input id="report-top-n" name="topN" type="number" min={1} max={100} step={1} required
                defaultValue={result.filters.topN} className="form-input" />
            </div>
            <button type="submit" className="button-primary sm:col-span-3">Run Report</button>
          </form>
        </section>
      </ErpShell>
    );
  }
  if (result.kind !== 'ok') return <Unavailable />;

  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/reports">
      <Link href="/erp/modules/reports" className="text-sm font-medium text-teal underline print:hidden">← Reports</Link>
      <section className="print-report mt-4 rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7 print:mt-0 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="hidden text-xs font-semibold print:block">HOPE, INC. · ERP SYSTEM</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal print:hidden">Reports / Read-only</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">{result.report.title}</h1>
            {result.report.subtitle && <p className="mt-2 text-sm text-muted">{result.report.subtitle}</p>}
          </div>
          <ReportPrintActions title={result.report.title} />
        </header>
        {result.report.rows.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No rows match this report.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-md border border-line print:overflow-visible print:rounded-none print:border-0">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm print:min-w-0">
              <caption className="sr-only">{result.report.title}</caption>
              <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>{result.report.columns.map((column) => <th key={column.key} scope="col" className="px-4 py-3">{column.label}</th>)}</tr>
              </thead>
              <tbody>
                {result.report.rows.map((row, index) => <tr key={`${index}-${row.employeeNo ?? row.productCode ?? row.effectiveDate ?? ''}`} className="border-t border-line bg-surface text-ink">
                  {result.report.columns.map((column) => <td key={column.key} className="whitespace-nowrap px-4 py-3 print:whitespace-normal print:px-2 print:py-1">{row[column.key] || '—'}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ErpShell>
  );
}
