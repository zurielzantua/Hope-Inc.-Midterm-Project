import { handleJobStatusRequest } from '@/lib/job-mutations';
import { jobMutationDependencies } from '@/lib/job-mutations-server';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ jobCode: string }> }) {
  const { jobCode } = await params;
  return handleJobStatusRequest(request, jobCode, jobMutationDependencies());
}
