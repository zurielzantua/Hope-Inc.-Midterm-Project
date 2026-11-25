import { notFound, redirect } from 'next/navigation';
import { jobHistoryDependencies } from '@/lib/job-history-server';
import { loadJobHistoryEditPage } from '@/lib/job-history';
import { ErpShell } from '../../../../../../../erp-shell';
import { EmployeeHistoryForm } from '../../../../../employee-history-form';

export const dynamic = 'force-dynamic';

type EditHistoryPageProps = { params: Promise<{ empNo: string; jobCode: string; effectiveDate: string }> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Job History is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function EditEmployeeHistoryPage({ params }: EditHistoryPageProps) {
  const { empNo, jobCode, effectiveDate } = await params;
  const result = await loadJobHistoryEditPage(empNo, jobCode, effectiveDate, jobHistoryDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;

  const { access, employee, history, historyKey, jobs, departments, canViewSalary } = result.data;
  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <EmployeeHistoryForm mode="edit" employee={employee} jobs={jobs} departments={departments}
        history={history} historyKey={historyKey} canViewHistory={canViewSalary} />
    </ErpShell>
  );
}
