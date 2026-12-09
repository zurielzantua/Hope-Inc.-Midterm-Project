import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { jobHistoryDependencies } from '@/lib/job-history-server';
import { loadJobHistoryPage } from '@/lib/job-history';
import {
  filterJobHistoryByStatus,
  formatSalary,
  jobHistoryStatusCounts,
  parseJobHistoryStatus,
  sortJobHistoryNewestFirst,
} from '@/lib/job-history-view';
import { ErpShell } from '../../../../../erp-shell';
import { RecordStatusTabs } from '../../../../../record-status-tabs';
import { HrSectionNavigation } from '../../../hr-section-navigation';
import { EmployeeHistoryStatusAction } from '../../../employee-history-status-action';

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

  const { access, employee, records: loadedRecords, currentPosition } = result.data;
  const isManager = access.role === 'admin' || access.role === 'superadmin';
  // Prototype Job History: newest first; managers get Active / Inactive / All tabs with counts.
  // Users only ever receive active rows from the server.
  const status = isManager ? parseJobHistoryStatus(query.status) : 'active';
  const counts = jobHistoryStatusCounts(loadedRecords);
  const records = filterJobHistoryByStatus(sortJobHistoryNewestFirst(loadedRecords), isManager ? status : 'all');
  const historyPath = `/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history`;
  const canAdd = access.rights.includes('add_job_history') && employee.recordStatus !== 'inactive';
  const employeeActive = employee.recordStatus !== 'inactive';
  const canEdit = access.rights.includes('edit_job_history') && employeeActive;
  const canDelete = access.rights.includes('delete_job_history');
  const canRestore = isManager && employeeActive;
  const showActions = canEdit || canDelete || (canRestore && records.some(({ recordStatus }) => recordStatus === 'inactive'));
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal">Human Resources / Employees</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Job History · {employee.employeeNo}</h1>
            <p className="mt-2 text-sm text-muted">{[employee.firstName, employee.lastName].filter(Boolean).join(' ')}</p>
          </div>
          {canAdd && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history/new`} className="button-primary">Add History</Link>}
        </div>

        {notice && <p role="status" className="mt-4 rounded-md border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-ink">{notice}</p>}

        <section aria-label="Current position" className="mt-5 rounded-md border border-teal/20 bg-teal/5 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-teal">Current Job / Department</h2>
          <p className="mt-2 text-sm font-semibold text-ink">
            {currentPosition
              ? `${currentPosition.jobCode}${currentPosition.jobDescription ? ` · ${currentPosition.jobDescription}` : ''}${currentPosition.departmentName ? ` · ${currentPosition.departmentName}` : ''}`
              : 'No current position'}
          </p>
          {currentPosition && <p className="mt-1 text-sm text-muted">Effective {currentPosition.effectiveDate}</p>}
        </section>

        {isManager && (
          <RecordStatusTabs basePath={historyPath} current={status} counts={counts} search="" label="Job History status" />
        )}

        {records.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No Job History entries are available.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
              <caption className="sr-only">Job History, newest effective date first</caption>
              <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Effective Date</th>
                  <th scope="col" className="px-4 py-3">Job</th>
                  <th scope="col" className="px-4 py-3">Department</th>
                  <th scope="col" className="px-4 py-3">Salary</th>
                  {isManager && <th scope="col" className="px-4 py-3">Status</th>}
                  {isManager && <th scope="col" className="px-4 py-3">Stamp</th>}
                  {showActions && <th scope="col" className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={`${record.effectiveDate}-${record.jobCode}`}
                    className={`border-t border-line ${record.recordStatus === 'inactive' ? 'bg-cloud text-muted' : 'bg-surface text-ink'}`}>
                    <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold">
                      {record.effectiveDate}{record.isCurrent && <span className="ml-2 rounded-full bg-teal/10 px-2 py-1 text-xs text-teal">Current</span>}
                    </th>
                    <td className="px-4 py-3">{record.jobCode}{record.jobDescription ? ` · ${record.jobDescription}` : ''}</td>
                    <td className="px-4 py-3">{record.departmentCode ?? '—'}{record.departmentName ? ` · ${record.departmentName}` : ''}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">{formatSalary(record.salary)}</td>
                    {isManager && <td className="whitespace-nowrap px-4 py-3">{record.recordStatus === 'inactive' ? 'Inactive' : 'Active'}</td>}
                    {isManager && <td className="px-4 py-3">{record.stamp || '—'}</td>}
                    {showActions && <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-3">
                      {canEdit && record.recordStatus !== 'inactive' && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history/${encodeURIComponent(record.jobCode)}/${encodeURIComponent(record.effectiveDate)}`}
                        className="font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Edit</Link>}
                      <EmployeeHistoryStatusAction employeeNo={employee.employeeNo} jobCode={record.jobCode}
                        effectiveDate={record.effectiveDate} isDeleted={record.recordStatus === 'inactive'}
                        canDelete={canDelete} canRestore={canRestore} />
                    </div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 border-t border-line pt-4">
          <Link href="/erp/modules/human-resources/employees" className="text-sm font-medium text-teal underline">Back to Employees</Link>
        </div>
      </section>
    </ErpShell>
  );
}
