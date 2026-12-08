import { notFound, redirect } from 'next/navigation';
import type { JobMutationActor } from '@/lib/job-mutations';
import { jobMutationDependencies } from '@/lib/job-mutations-server';
import { ErpShell } from '../../../../../erp-shell';
import { JobForm } from '../../../job-form';

export const dynamic = 'force-dynamic';

type EditJobPageProps = { params: Promise<{ jobCode: string }> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Human Resources is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function EditJobPage({ params }: EditJobPageProps) {
  const { jobCode } = await params;
  if (!/^[A-Za-z0-9]{1,4}$/.test(jobCode)) notFound();

  const deps = jobMutationDependencies();
  let access: JobMutationActor | null;
  try { access = await deps.getActor(); }
  catch { return <Unavailable />; }
  if (!access) redirect('/');
  if (!access.modules.some(({ code }) => code === 'human_resources') || !access.rights.includes('edit_job')) notFound();

  let job;
  try { job = await deps.getJobForEdit(jobCode.toUpperCase(), access.role); }
  catch { return <Unavailable />; }
  // Inactive jobs must be restored before they can be edited.
  if (!job || job.status === 'inactive') notFound();

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/human-resources">
      <JobForm mode="edit" role={access.role} job={job} />
    </ErpShell>
  );
}
