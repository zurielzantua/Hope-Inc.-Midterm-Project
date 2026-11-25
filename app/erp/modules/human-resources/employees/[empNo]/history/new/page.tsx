import { notFound, redirect } from 'next/navigation';
import { jobHistoryDependencies } from '@/lib/job-history-server';
import { loadJobHistoryNewPage } from '@/lib/job-history';
import { ErpShell } from '../../../../../../erp-shell';
import { EmployeeHistoryForm } from '../../../../employee-history-form';

export const dynamic = 'force-dynamic';

type NewHistoryPageProps = { params: Promise<{ empNo: string }> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Job History is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function NewEmployeeHistoryPage({ params }: NewHistoryPageProps) {
  const { empNo } = await params;
  const result = await loadJobHistoryNewPage(empNo, jobHistoryDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;

  const { access, employee, jobs, departments } = result.data;
  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <EmployeeHistoryForm mode="add" employee={employee} jobs={jobs} departments={departments}
        canViewHistory={access.rights.includes('view_job_history')} />
    </ErpShell>
  );
}
