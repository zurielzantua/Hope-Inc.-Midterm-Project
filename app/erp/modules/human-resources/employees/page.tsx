import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { employeeListDependencies } from '@/lib/employee-list-server';
import { loadEmployeeList } from '@/lib/employee-list';
import { ErpShell } from '../../../erp-shell';
import { RecordStatusTabs } from '../../../record-status-tabs';
import { HrSectionNavigation } from '../hr-section-navigation';
import { EmployeeStatusAction } from '../employee-status-action';

export const dynamic = 'force-dynamic';

type EmployeePageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function ErrorPage({ message }: { message: string }) {
  return (
    <main className="min-h-screen bg-cloud px-4 py-5 text-ink sm:px-6 lg:px-8">
      <section role="alert" className="mx-auto max-w-3xl rounded-md border border-error/30 bg-surface p-5 shadow-soft">
        <h1 className="font-display text-xl font-bold text-navy">Human Resources is unavailable</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <Link href="/" className="mt-4 inline-flex font-semibold text-teal underline">Return to sign in</Link>
      </section>
    </main>
  );
}

export default async function EmployeePage({ searchParams }: EmployeePageProps) {
  const params = await searchParams;
  const notice = params.notice === 'created' ? 'added'
    : params.notice === 'updated' ? 'updated'
    : params.notice === 'deleted' ? 'moved to Inactive'
    : params.notice === 'restored' ? 'restored' : null;
  const result = await loadEmployeeList({
    search: params.q,
    recordStatus: params.recordStatus,
    employmentStatus: params.employmentStatus,
  }, employeeListDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (!('access' in result) || !result.access) {
    return <ErrorPage message="Your Human Resources access could not be verified. Refresh or sign in again." />;
  }

  const { role, modules, rights, canViewBirthDate, canViewJobHistory } = result.access;
  const isManager = role === 'admin' || role === 'superadmin';
  const canAddEmployee = rights.includes('add_employee');
  const canEditEmployee = rights.includes('edit_employee');
  const canDeleteEmployee = rights.includes('delete_employee');
  const canAddJobHistory = rights.includes('add_job_history');
  const canAddHistoryWithoutViewing = canAddJobHistory && !canViewJobHistory;
  const canRestoreEmployee = isManager;
  const historyNotice = params.notice === 'history-created' ? 'Job History entry added.'
    : params.notice === 'history-updated' ? 'Job History entry updated.' : null;

  return (
    <ErpShell role={role} modules={modules} currentPath="/erp/modules/human-resources" moduleLinksUnavailable={result.kind === 'unavailable'}>
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · HUMAN RESOURCES</p>
      </header>

      <HrSectionNavigation current="employees" />

      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">Human Resources</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Employees</h1>
            <p className="mt-2 text-sm text-muted">Search employees and distinguish current employment from record status.</p>
          </div>
          {canAddEmployee && <Link href="/erp/modules/human-resources/employees/new" className="button-primary">Add Employee</Link>}
        </div>

        {notice && <p role="status" className="mt-4 rounded-md border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-ink">
          Employee {notice} successfully.
        </p>}
        {historyNotice && <p role="status" className="mt-4 rounded-md border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-ink">{historyNotice}</p>}

        {!canViewJobHistory && (
          <p role="note" className="mt-4 rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">
            Current Job and Department are hidden because View Job History is not assigned.
          </p>
        )}

        {result.kind === 'unavailable' ? (
          <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">
            Employee records could not be loaded. Refresh the page or contact an administrator.
          </p>
        ) : result.kind === 'invalid' ? (
          <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">{result.message}</p>
        ) : (
          <>
            {isManager && result.counts && (
              <RecordStatusTabs basePath="/erp/modules/human-resources/employees" current={result.filters.recordStatus}
                counts={result.counts} search={result.filters.search} label="Employee record status"
                statusParam="recordStatus" extraParams={{ employmentStatus: result.filters.employmentStatus === 'all' ? '' : result.filters.employmentStatus }} />
            )}
            <form action="/erp/modules/human-resources/employees" method="get"
              className="mt-5 grid gap-3 rounded-md border border-line bg-cloud p-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-end">
              <div>
                <label htmlFor="employee-search" className="mb-1 block text-sm font-medium text-ink">Search employees</label>
                <input id="employee-search" name="q" type="search" maxLength={100}
                  defaultValue={result.filters.search} placeholder="Employee No., first name or last name" className="form-input" />
              </div>
              {isManager && <input type="hidden" name="recordStatus" value={result.filters.recordStatus} />}
              <div>
                <label htmlFor="employee-employment-status" className="mb-1 block text-sm font-medium text-ink">Employment</label>
                <select id="employee-employment-status" name="employmentStatus" defaultValue={result.filters.employmentStatus} className="form-input">
                  <option value="all">All</option>
                  <option value="employed">Employed</option>
                  <option value="separated">Separated</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" className="min-h-11 rounded-md bg-teal px-4 text-sm font-semibold text-white hover:bg-teal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze">
                  Search
                </button>
                <Link href="/erp/modules/human-resources/employees" className="text-sm font-medium text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">
                  Clear
                </Link>
              </div>
            </form>

            {result.employees.length === 0 ? (
              <p className="mt-5 rounded-md border border-line bg-surface px-4 py-5 text-sm text-muted">
                {result.filters.search ? 'No employees match this search.' : 'No employees to display.'}
              </p>
            ) : (
              <div className="mt-5 overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
                  <caption className="sr-only">Employee records</caption>
                  <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Employee No.</th>
                      <th scope="col" className="px-4 py-3">Name</th>
                      <th scope="col" className="px-4 py-3">Gender</th>
                      {canViewBirthDate && <th scope="col" className="px-4 py-3">Birth Date</th>}
                      <th scope="col" className="px-4 py-3">Hire Date</th>
                      <th scope="col" className="px-4 py-3">Separation Date</th>
                      <th scope="col" className="px-4 py-3">Employment</th>
                      {canViewJobHistory && <th scope="col" className="px-4 py-3">Current Job / Department</th>}
                      {isManager && <th scope="col" className="px-4 py-3">Record Status</th>}
                      {isManager && <th scope="col" className="px-4 py-3">Stamp</th>}
                      <th scope="col" className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.employees.map((employee) => (
                      <tr key={employee.employeeNo}
                        className={`border-t border-line ${employee.recordStatus === 'inactive' ? 'bg-cloud text-muted' : 'bg-surface text-ink'}`}>
                        <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold">
                          <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/profile`}
                            aria-label={`Employee profile ${employee.employeeNo}`}
                            className="text-navy underline decoration-line underline-offset-4 hover:text-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">{employee.employeeNo}</Link>
                        </th>
                        <td className="px-4 py-3">{[employee.firstName, employee.lastName].filter(Boolean).join(' ') || '—'}</td>
                        <td className="px-4 py-3">{employee.gender || '—'}</td>
                        {canViewBirthDate && <td className="whitespace-nowrap px-4 py-3">{employee.birthDate || '—'}</td>}
                        <td className="whitespace-nowrap px-4 py-3">{employee.hireDate || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3">{employee.separationDate || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3">{employee.employmentStatus === 'separated' ? 'Separated' : 'Employed'}</td>
                        {canViewJobHistory && (
                          <td className="px-4 py-3">
                            {employee.currentJobCode
                              ? `${employee.currentJobCode}${employee.currentJobDescription ? ` · ${employee.currentJobDescription}` : ''}${employee.currentDepartmentName ? ` · ${employee.currentDepartmentName}` : ''}`
                              : 'No current history'}
                          </td>
                        )}
                        {isManager && <td className="whitespace-nowrap px-4 py-3">{employee.recordStatus === 'inactive' ? 'Inactive' : 'Active'}</td>}
                        {isManager && <td className="px-4 py-3">{employee.stamp || '—'}</td>}
                        <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-3">
                          {/* Guide §3.5: "The History button on an employee opens JOBHISTORY". */}
                          {canViewJobHistory && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history`}
                            className="font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">History</Link>}
                          {canEditEmployee && employee.recordStatus !== 'inactive' && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/edit`}
                            className="font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Edit</Link>}
                          {canAddHistoryWithoutViewing && employee.recordStatus !== 'inactive' && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history/new`}
                            className="font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Add History</Link>}
                          <EmployeeStatusAction employeeNo={employee.employeeNo}
                            isDeleted={employee.recordStatus === 'inactive'}
                            canDelete={canDeleteEmployee} canRestore={canRestoreEmployee} />
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </ErpShell>
  );
}
