import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { jobHistoryDependencies } from '@/lib/job-history-server';
import { loadJobHistoryPage } from '@/lib/job-history';
import { parseJobHistoryStatus } from '@/lib/job-history-view';
import { ErpShell } from '../../../../../erp-shell';
import { HrSectionNavigation } from '../../../hr-section-navigation';
import { EmployeeHistoryTimeline } from '../../../employee-history-timeline';

export const dynamic = 'force-dynamic';

type JobHistoryPageProps = {
  params: Promise<{ empNo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Job History is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function EmployeeHistoryPage({ params, searchParams }: JobHistoryPageProps) {
  const [{ empNo }, query] = await Promise.all([params, searchParams]);
  const result = await loadJobHistoryPage(empNo, jobHistoryDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;

  const { access, employee, records, currentPosition } = result.data;
  const notice = query.notice === 'created' ? 'Job History entry added.'
    : query.notice === 'updated' ? 'Job History entry updated.'
    : query.notice === 'deleted' ? 'Job History entry moved to Inactive.'
    : query.notice === 'restored' ? 'Job History entry restored.' : null;

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · HUMAN RESOURCES</p>
      </header>
      <HrSectionNavigation current="employees" />
      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">Human Resources / Employees</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Job History · {employee.employeeNo}</h1>
        <p className="mt-2 text-sm text-muted">{[employee.firstName, employee.lastName].filter(Boolean).join(' ')}</p>
        <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/profile`}
          className="mt-2 inline-flex text-sm font-medium text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">View employee profile</Link>
        {notice && <p role="status" className="mt-4 rounded-md border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-ink">{notice}</p>}
      </section>
      <EmployeeHistoryTimeline employee={employee} records={records} currentPosition={currentPosition}
        role={access.role} rights={access.rights} status={parseJobHistoryStatus(query.status)}
        basePath={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history`} />
      <section className="rounded-md border border-line bg-surface p-4 shadow-soft">
        <div className="mt-6 border-t border-line pt-4">
          <Link href="/erp/modules/human-resources/employees" className="text-sm font-medium text-teal underline">Back to Employees</Link>
        </div>
      </section>
    </ErpShell>
  );
}
