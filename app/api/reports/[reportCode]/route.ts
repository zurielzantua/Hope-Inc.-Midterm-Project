import { handleReportRequest } from '@/lib/reports';
import { reportDependencies } from '@/lib/reports-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ reportCode: string }> }) {
  const { reportCode } = await params;
  return handleReportRequest(request, reportCode, reportDependencies());
}
