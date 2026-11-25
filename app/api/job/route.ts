import { handleCreateJobRequest } from '@/lib/job-mutations';
import { jobMutationDependencies } from '@/lib/job-mutations-server';
import { handleJobListRequest } from '@/lib/job-list';
import { jobListDependencies } from '@/lib/job-list-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleJobListRequest(request, jobListDependencies());
}

export async function POST(request: Request) {
  return handleCreateJobRequest(request, jobMutationDependencies());
}
