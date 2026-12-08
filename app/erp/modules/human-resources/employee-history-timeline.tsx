import Link from 'next/link';
import type { HistoryEmployee, JobHistoryRecord } from '@/lib/job-history';
import {
  filterJobHistoryByStatus,
  formatSalary,
  jobHistoryStatusCounts,
  sortJobHistoryNewestFirst,
  type JobHistoryStatusFilter,
} from '@/lib/job-history-view';
import { RecordStatusTabs } from '../../record-status-tabs';
import { EmployeeHistoryStatusAction } from './employee-history-status-action';
import { EmptyState, StatusBadge, rowClass } from '@/app/ui';
import { RecordStatusBadge } from './hr-badges';

export function EmployeeHistoryTimeline({ employee, records: loadedRecords, currentPosition, role, rights, status = 'all', basePath }: {
  employee: HistoryEmployee;
  records: JobHistoryRecord[];
  currentPosition: {
    jobCode: string;
    jobDescription: string | null;
    departmentCode: string | null;
    departmentName: string | null;
    effectiveDate: string;
  } | null;
  role: string;
  rights: string[];
  /** Manager status tab (Active / Inactive / All). Users only ever receive active rows. */
  status?: JobHistoryStatusFilter;
  /** Page that hosts the timeline; the status tabs link back to it. */
  basePath: string;
}) {
  const isManager = role === 'admin' || role === 'superadmin';
  // Prototype Job History: newest effective date first.
  const counts = jobHistoryStatusCounts(loadedRecords);
  const records = filterJobHistoryByStatus(sortJobHistoryNewestFirst(loadedRecords), isManager ? status : 'all');
  const employeeActive = employee.recordStatus !== 'inactive';
  const canAdd = rights.includes('add_job_history') && employeeActive;
  const canEdit = rights.includes('edit_job_history') && employeeActive;
  const canDelete = rights.includes('delete_job_history');
  const canRestore = isManager && employeeActive;
  const showActions = canEdit || records.some((record) => record.recordStatus === 'inactive' ? canRestore : canDelete);

  return (
    <section aria-label="Job History" className="min-w-0 space-y-4 rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-section">Job History</h2>
          <p className="mt-1 text-sm text-muted">Promotions, transfers, and salary changes, newest first.</p>
        </div>
        {canAdd && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history/new`} className="button-primary">Add History</Link>}
      </div>

      <section aria-label="Current position" className="mt-5 rounded-md border border-teal/20 bg-teal/5 p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-primary">Current Job / Department</h2>
        <p className="mt-2 text-sm font-semibold text-ink">
          {currentPosition
            ? `${currentPosition.jobCode}${currentPosition.jobDescription ? ` · ${currentPosition.jobDescription}` : ''}${currentPosition.departmentName ? ` · ${currentPosition.departmentName}` : ''}`
            : 'No current position'}
        </p>
        {currentPosition && <p className="mt-1 text-sm text-muted">Effective {currentPosition.effectiveDate}</p>}
      </section>

      {isManager && (
        <RecordStatusTabs basePath={basePath} current={status} counts={counts} search="" label="Job History status" />
      )}

      {records.length === 0 ? (
        <EmptyState title="No Job History entries are available" />
      ) : (
        <div role="region" aria-label="Job History records" tabIndex={0} className="table-scroll overflow-x-auto rounded-panel border border-line">
          <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
            <caption className="sr-only">Job History, newest effective date first</caption>
            <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Effective Date</th>
                <th scope="col" className="px-4 py-3">Job</th>
                <th scope="col" className="px-4 py-3">Department</th>
                <th scope="col" className="px-4 py-3 text-right">Salary</th>
                {isManager && <th scope="col" className="px-4 py-3">Status</th>}
                {isManager && <th scope="col" className="px-4 py-3">Stamp</th>}
                {showActions && <th scope="col" className="px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={`${record.effectiveDate}-${record.jobCode}`}
                  className={rowClass(record.recordStatus === 'inactive')}>
                  <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold">
                    {record.effectiveDate}{record.isCurrent && <StatusBadge status="Current" tone="info" className="ml-2" />}
                  </th>
                  <td className="px-4 py-3">{record.jobCode}{record.jobDescription ? ` · ${record.jobDescription}` : ''}</td>
                  <td className="px-4 py-3">{record.departmentCode ?? '—'}{record.departmentName ? ` · ${record.departmentName}` : ''}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatSalary(record.salary)}</td>
                  {isManager && <td className="whitespace-nowrap px-4 py-3"><RecordStatusBadge inactive={record.recordStatus === 'inactive'} /></td>}
                  {isManager && <td className="px-4 py-3">{record.stamp || '—'}</td>}
                  {showActions && <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-3">
                    {canEdit && record.recordStatus !== 'inactive' && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history/${encodeURIComponent(record.jobCode)}/${encodeURIComponent(record.effectiveDate)}`}
                      className="font-semibold text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Edit</Link>}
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
    </section>
  );
}
