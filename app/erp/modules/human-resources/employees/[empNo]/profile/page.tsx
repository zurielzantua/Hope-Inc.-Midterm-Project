import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { employeeMutationDependencies } from '@/lib/employee-mutations-server';
import { jobHistoryDependencies } from '@/lib/job-history-server';
import { loadJobHistoryPage } from '@/lib/job-history';
import { parseJobHistoryStatus } from '@/lib/job-history-view';
import { ErpShell } from '../../../../../erp-shell';
import { HrSectionNavigation } from '../../../hr-section-navigation';
import { EmployeeHistoryTimeline } from '../../../employee-history-timeline';
import { EmployeeStatusAction } from '../../../employee-status-action';

export const dynamic = 'force-dynamic';

type EmployeeProfilePageProps = {
  params: Promise<{ empNo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Employee Profile is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function EmployeeProfilePage({ params, searchParams }: EmployeeProfilePageProps) {
  const [{ empNo }, query] = await Promise.all([params, searchParams]);
  if (!/^[A-Za-z0-9-]{1,5}$/.test(empNo)) notFound();
  const employeeDeps = employeeMutationDependencies();
  let access;
  try { access = await employeeDeps.getActor(); }
  catch { return <Unavailable />; }
  if (!access) redirect('/');
  if (!['user', 'admin', 'superadmin'].includes(access.role) ||
      !access.modules.some(({ code }) => code === 'human_resources')) notFound();

  let employee;
  try { employee = await employeeDeps.getEmployeeForEdit(empNo.toUpperCase(), access.role); }
  catch { return <Unavailable />; }
  if (!employee) notFound();

  const isManager = access.role === 'admin' || access.role === 'superadmin';
  const isActiveRecord = employee.recordStatus !== 'inactive';
  const canViewHistory = access.rights.includes('view_job_history');
  const canAddHistory = access.rights.includes('add_job_history') && isActiveRecord;
  // Deleted records cannot be edited (the edit page returns 404); managers restore them instead, as on the list.
  const canEditEmployee = access.rights.includes('edit_employee') && isActiveRecord;
  const canRestoreEmployee = isManager && !isActiveRecord;

  let history: Awaited<ReturnType<typeof loadJobHistoryPage>> | null = null;
  if (canViewHistory) history = await loadJobHistoryPage(empNo, jobHistoryDependencies());
  if (history?.kind === 'unauthenticated') redirect('/');

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · HUMAN RESOURCES</p>
      </header>
      <HrSectionNavigation current="employees" />

      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal">Human Resources / Employees</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Employee Profile</h1>
            <p className="mt-2 text-sm text-muted">{employee.employeeNo} · {[employee.firstName, employee.lastName].filter(Boolean).join(' ')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {canEditEmployee && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/edit`} className="button-secondary">Edit Employee</Link>}
            {canRestoreEmployee && <EmployeeStatusAction employeeNo={employee.employeeNo} isDeleted canDelete={false} canRestore />}
            {canAddHistory && !canViewHistory && <Link href={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history/new`} className="button-primary">Add History</Link>}
          </div>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Employee No.</dt><dd className="mt-1 text-sm font-semibold text-ink">{employee.employeeNo}</dd></div>
          <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">First Name</dt><dd className="mt-1 text-sm text-ink">{employee.firstName || '—'}</dd></div>
          <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Last Name</dt><dd className="mt-1 text-sm text-ink">{employee.lastName || '—'}</dd></div>
          <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Gender</dt><dd className="mt-1 text-sm text-ink">{employee.gender || '—'}</dd></div>
          {isManager && <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Birth Date</dt><dd className="mt-1 text-sm text-ink">{employee.birthDate || '—'}</dd></div>}
          <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Hire Date</dt><dd className="mt-1 text-sm text-ink">{employee.hireDate || '—'}</dd></div>
          <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Employment</dt><dd className="mt-1 text-sm text-ink">{employee.separationDate ? 'Separated' : 'Employed'}</dd></div>
          {employee.separationDate && <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Separation Date</dt><dd className="mt-1 text-sm text-ink">{employee.separationDate}</dd></div>}
          {isManager && <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Record Status</dt><dd className="mt-1 text-sm text-ink">{employee.recordStatus === 'inactive' ? 'Inactive' : 'Active'}</dd></div>}
          {isManager && <div className="rounded-md border border-line bg-cloud p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Stamp</dt><dd className="mt-1 text-sm text-ink">{employee.stamp || '—'}</dd></div>}
        </dl>
      </section>

      {history?.kind === 'ok' ? (
        <EmployeeHistoryTimeline employee={history.data.employee} records={history.data.records}
          currentPosition={history.data.currentPosition} role={history.data.access.role} rights={history.data.access.rights}
          status={parseJobHistoryStatus(query.status)}
          basePath={`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/profile`} />
      ) : canViewHistory && history?.kind === 'unavailable' ? (
        <p role="alert" className="rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">Job History could not be loaded. Refresh or contact an administrator.</p>
      ) : !canViewHistory || history?.kind === 'forbidden' ? (
        <section className="rounded-md border border-line bg-cloud p-5">
          <h2 className="font-semibold text-navy">Job History is restricted</h2>
          <p className="mt-1 text-sm text-muted">View Job History must be assigned to see current or historical positions and salary.</p>
        </section>
      ) : history?.kind === 'not_found' ? (
        <p role="status" className="rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">The employee or history data changed. Refresh the profile.</p>
      ) : null}

      <div className="border-t border-line pt-4">
        <Link href="/erp/modules/human-resources/employees" className="text-sm font-medium text-teal underline">Back to Employees</Link>
      </div>
    </ErpShell>
  );
}
