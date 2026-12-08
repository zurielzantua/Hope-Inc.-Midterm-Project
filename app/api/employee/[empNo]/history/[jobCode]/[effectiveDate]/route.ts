import { handleUpdateHistoryRequest } from '@/lib/job-history';
import { jobHistoryDependencies } from '@/lib/job-history-server';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ empNo: string; jobCode: string; effectiveDate: string }> }) {
  const { empNo, jobCode, effectiveDate } = await params;
  return handleUpdateHistoryRequest(request, empNo, jobCode, effectiveDate, jobHistoryDependencies());
}
