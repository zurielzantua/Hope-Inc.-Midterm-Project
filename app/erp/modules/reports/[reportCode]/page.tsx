import Link from 'next/link';
import type { ReactNode } from 'react';
import { notFound, redirect } from 'next/navigation';
import { ArrowCounterClockwise, UserSwitch } from '@phosphor-icons/react/dist/ssr';
import { EmptyState, LinkButton, PageHeader, Panel, RowHeader, StatusBadge, Table, Td, Th, THead, formatDate, formatNumber, rowClass } from '@/app/ui';
import { ErpShell } from '../../../erp-shell';
import { REPORTS, loadReportPage, reportCellText, type ReportColumn, type ReportRow } from '@/lib/reports';
import { reportDependencies } from '@/lib/reports-server';
import { ReportPrintActions } from '../print-button';
import { DATE_REPORT_COLUMNS, KEY_REPORT_COLUMNS, NUMERIC_REPORT_COLUMNS, STATUS_REPORT_COLUMNS } from '../report-groups';

export const dynamic = 'force-dynamic';

const INDEX_PATH = '/erp/modules/reports';

type ReportPageProps = {
  params: Promise<{ reportCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function ErrorPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink">
      <section role="alert" className="mx-auto max-w-xl rounded-panel border border-danger/30 bg-surface p-6 shadow-panel">
        <h1 className="text-title text-ink">{title}</h1>
        <div className="mt-2 text-sm text-muted">{children}</div>
      </section>
    </main>
  );
}

function Unavailable() {
  return (
    <ErrorPage title="Report is unavailable">
      <p>Report data is temporarily unavailable. Refresh or contact an administrator.</p>
      <Link href={INDEX_PATH} className="button-link mt-4">Back to Reports</Link>
    </ErrorPage>
  );
}

/** Generation time printed with the report; the zone name keeps it unambiguous on paper. */
function generatedAt() {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(new Date());
}

function dateRangeText(from: string, to: string) {
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from) return `From ${formatDate(from)}`;
  if (to) return `Up to ${formatDate(to)}`;
  return 'All dates';
}

/** Applied criteria, shown on screen and in print so a printed report explains itself. */
function AppliedCriteria({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <section aria-label="Applied criteria" className="rounded-panel border border-line bg-subtle px-4 py-3 print:border-0 print:bg-transparent print:p-0">
      <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:flex lg:flex-wrap">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-meta font-semibold text-muted">{item.label}</dt>
            <dd className="text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ReportCell({ column, row }: { column: ReportColumn; row: ReportRow }) {
  const raw = row[column.key];
  if (KEY_REPORT_COLUMNS.has(column.key)) {
    return <RowHeader>{DATE_REPORT_COLUMNS.has(column.key) ? formatDate(raw) : reportCellText(column, row)}</RowHeader>;
  }
  if (column.format === 'money') return <Td numeric>{reportCellText(column, row)}</Td>;
  if (column.key === 'totalQuantity') return <Td numeric>{formatNumber(raw)}</Td>;
  if (NUMERIC_REPORT_COLUMNS.has(column.key)) return <Td numeric>{reportCellText(column, row)}</Td>;
  if (DATE_REPORT_COLUMNS.has(column.key)) return <Td className="whitespace-nowrap tabular-nums">{formatDate(raw)}</Td>;
  if (STATUS_REPORT_COLUMNS.has(column.key) && raw) return <Td><StatusBadge status={raw} /></Td>;
  if (column.key === 'stamp') return <Td muted className="min-w-[11rem]">{reportCellText(column, row)}</Td>;
  return <Td className="min-w-[8rem]">{reportCellText(column, row)}</Td>;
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
    return (
      <ErrorPage title="Check the report criteria">
        <p>{result.message}</p>
        <Link href={`${INDEX_PATH}/${reportCode}`} className="button-link mt-4">Choose again</Link>
      </ErrorPage>
    );
  }

  const basePath = `${INDEX_PATH}/${reportCode}`;
  const definition = REPORTS.find((report) => report.code === reportCode);

  if (result.kind === 'select_employee') {
    return (
      <ErpShell role={result.access.role} modules={result.access.modules} currentPath={INDEX_PATH}>
        <PageHeader
          title={result.title}
          description={definition?.description}
          breadcrumbs={[{ label: 'Reports', href: INDEX_PATH }, { label: result.title }]}
        />
        {result.employees.length === 0 ? (
          <EmptyState title="No employees are available for this report" description="Employees added in Human Resources appear here." />
        ) : (
          <Panel aria-labelledby="report-criteria-heading" className="max-w-2xl">
            <h2 id="report-criteria-heading" className="text-section text-ink">Report criteria</h2>
            <p className="mt-1 text-sm text-muted">Choose the employee whose job history you want to see.</p>
            <form action={basePath} method="get" className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="report-employee" className="field-label">Employee <span aria-hidden="true">*</span></label>
                <select id="report-employee" name="employee" required defaultValue="" className="form-input">
                  <option value="" disabled>Select an Employee</option>
                  {result.employees.map((employee) => <option key={employee.employeeNo} value={employee.employeeNo}>
                    {employee.employeeNo} · {employee.name}
                  </option>)}
                </select>
              </div>
              <button type="submit" className="button-primary">View Report</button>
            </form>
          </Panel>
        )}
      </ErpShell>
    );
  }
  if (result.kind !== 'ok') return <Unavailable />;

  const { report } = result;
  const filters = report.filters;
  const isJobHistory = report.code === 'employee-job-history';
  const salaryShown = report.columns.some((column) => column.key === 'salary');
  // The server writes "<Employee No.> · <Name>" first, then any salary note.
  const employeeLabel = isJobHistory && report.subtitle ? report.subtitle.split(' · Salary hidden')[0] : null;
  const rowCount = report.rows.length;
  const criteria: Array<{ label: string; value: ReactNode }> = [];
  if (filters) {
    criteria.push({ label: 'Date range', value: dateRangeText(filters.from, filters.to) });
    criteria.push({ label: 'Top N', value: <span className="tabular-nums">Top {filters.topN}</span> });
    criteria.push({ label: 'Included', value: 'Sales with unavailable totals are excluded' });
  } else if (isJobHistory) {
    criteria.push({ label: 'Employee', value: employeeLabel ?? '—' });
    criteria.push({ label: 'Salary', value: salaryShown ? 'Shown' : 'Hidden: the View Job History right is not assigned' });
  } else {
    criteria.push({ label: 'Scope', value: definition?.description ?? 'All records' });
  }
  criteria.push({ label: 'Rows', value: <span className="tabular-nums">{formatNumber(rowCount)}</span> });
  criteria.push({ label: 'Generated', value: generatedAt() });

  const hasDateRange = Boolean(filters && (filters.from || filters.to));

  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath={INDEX_PATH}>
      <div className="print-report space-y-5 print:space-y-3">
        <p className="hidden text-meta font-semibold print:block">HOPE, INC. · ERP SYSTEM</p>
        <PageHeader
          title={report.title}
          description={definition?.description}
          breadcrumbs={[{ label: 'Reports', href: INDEX_PATH }, { label: report.title }]}
          actions={<>
            {isJobHistory && <LinkButton href={basePath} variant="secondary" icon={<UserSwitch size={16} aria-hidden="true" />}>Change employee</LinkButton>}
            <ReportPrintActions title={result.report.title} />
          </>}
        />

        {report.filters && (
          <Panel aria-labelledby="report-criteria-heading" className="print:hidden">
            <h2 id="report-criteria-heading" className="text-section text-ink">Report criteria</h2>
            <form action={basePath} method="get"
              className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,12rem))_auto] lg:items-end">
              <div>
                <label htmlFor="report-from" className="field-label">From</label>
                <input id="report-from" name="from" type="date" defaultValue={report.filters.from} aria-describedby="report-dates-hint" className="form-input" />
              </div>
              <div>
                <label htmlFor="report-to" className="field-label">To</label>
                <input id="report-to" name="to" type="date" defaultValue={report.filters.to} aria-describedby="report-dates-hint" className="form-input" />
              </div>
              <div>
                <label htmlFor="report-top-n" className="field-label">Top N <span aria-hidden="true">*</span></label>
                <input id="report-top-n" name="topN" type="number" min={1} max={100} step={1} required inputMode="numeric"
                  defaultValue={report.filters.topN} aria-describedby="report-top-n-hint" className="form-input tabular-nums" />
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:col-span-3 lg:col-span-1">
                <button type="submit" className="button-primary">Run Report</button>
                <LinkButton href={basePath} variant="tertiary" icon={<ArrowCounterClockwise size={16} aria-hidden="true" />}>Reset</LinkButton>
              </div>
              <p className="text-meta text-muted sm:col-span-3 lg:col-span-4">
                <span id="report-dates-hint">Leave From or To blank to include all dates on that side.</span>{' '}
                <span id="report-top-n-hint">Top N is a whole number from 1 to 100.</span>
              </p>
            </form>
          </Panel>
        )}

        <AppliedCriteria items={criteria} />

        {rowCount === 0 ? (
          filters ? (
            <EmptyState
              kind={hasDateRange ? 'no-results' : 'no-data'}
              title={hasDateRange ? 'No sales match these criteria' : 'No sales to rank yet'}
              description={hasDateRange ? 'Widen the date range or clear it to include all dates.' : 'Completed sales appear here once they are recorded.'}
              action={hasDateRange && <LinkButton href={`${basePath}?topN=${encodeURIComponent(filters.topN)}`} variant="secondary">Show all dates</LinkButton>}
            />
          ) : isJobHistory ? (
            <EmptyState title="No job history for this employee" description="Job assignments recorded in Human Resources appear here."
              action={<LinkButton href={basePath} variant="secondary">Choose another employee</LinkButton>} />
          ) : (
            <EmptyState title="No rows to display" description="Records appear here once they are added in their module." />
          )
        ) : (
          <div className="print:[&_table]:!min-w-0">
            <Table label={report.title} minWidth={`${Math.max(32, report.columns.length * 8)}rem`}>
              <THead>
                <tr>{report.columns.map((column) => (
                  <Th key={column.key} numeric={column.format === 'money' || NUMERIC_REPORT_COLUMNS.has(column.key)}>{column.label}</Th>
                ))}</tr>
              </THead>
              <tbody>
                {report.rows.map((row, index) => (
                  <tr key={`${index}-${row.employeeNo ?? row.productCode ?? row.effectiveDate ?? ''}`} className={rowClass(row.recordStatus === 'Inactive')}>
                    {report.columns.map((column) => <ReportCell key={column.key} column={column} row={row} />)}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </div>
    </ErpShell>
  );
}
