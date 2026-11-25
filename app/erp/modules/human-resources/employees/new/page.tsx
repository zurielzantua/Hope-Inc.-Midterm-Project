import { notFound, redirect } from 'next/navigation';
import { employeeMutationDependencies } from '@/lib/employee-mutations-server';
import { ErpShell } from '../../../../erp-shell';
import { EmployeeForm } from '../../employee-form';

export const dynamic = 'force-dynamic';

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Human Resources is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function AddEmployeePage() {
  const deps = employeeMutationDependencies();
  let access;
  try { access = await deps.getActor(); }
  catch { return <Unavailable />; }
  if (!access) redirect('/');
  if (!access.modules.some(({ code }) => code === 'human_resources') || !access.rights.includes('add_employee')) notFound();

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <EmployeeForm mode="add" role={access.role} />
    </ErpShell>
  );
}
