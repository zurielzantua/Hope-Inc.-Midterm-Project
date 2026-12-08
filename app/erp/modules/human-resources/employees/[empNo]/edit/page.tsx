import { notFound, redirect } from 'next/navigation';
import type { EmployeeMutationActor } from '@/lib/employee-mutations';
import { employeeMutationDependencies } from '@/lib/employee-mutations-server';
import { ErpShell } from '../../../../../erp-shell';
import { EmployeeForm } from '../../../employee-form';

export const dynamic = 'force-dynamic';

type EditEmployeePageProps = { params: Promise<{ empNo: string }> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Human Resources is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function EditEmployeePage({ params }: EditEmployeePageProps) {
  const { empNo } = await params;
  if (!/^[A-Za-z0-9-]{1,5}$/.test(empNo)) notFound();

  const deps = employeeMutationDependencies();
  let access: EmployeeMutationActor | null;
  try { access = await deps.getActor(); }
  catch { return <Unavailable />; }
  if (!access) redirect('/');
  if (!access.modules.some(({ code }) => code === 'human_resources') || !access.rights.includes('edit_employee')) notFound();

  let employee;
  try { employee = await deps.getEmployeeForEdit(empNo.toUpperCase(), access.role); }
  catch { return <Unavailable />; }
  // Inactive employees must be restored before they can be edited.
  if (!employee || employee.recordStatus === 'inactive') notFound();

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <EmployeeForm mode="edit" role={access.role} employee={employee} />
    </ErpShell>
  );
}
