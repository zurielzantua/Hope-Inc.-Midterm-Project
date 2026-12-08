import { handleCreateHistoryRequest } from '@/lib/job-history';
import { jobHistoryDependencies } from '@/lib/job-history-server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ empNo: string }> }) {
  const { empNo } = await params;
  return handleCreateHistoryRequest(request, empNo, jobHistoryDependencies());
}
