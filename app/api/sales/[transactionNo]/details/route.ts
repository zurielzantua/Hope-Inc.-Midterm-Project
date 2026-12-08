import { handleCreateSalesDetailRequest, handleListSalesDetailsRequest } from '@/lib/sales-details';
import { salesDetailDependencies } from '@/lib/sales-details-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ transactionNo: string }> }) {
  const { transactionNo } = await params;
  return handleListSalesDetailsRequest(request, transactionNo, salesDetailDependencies());
}

export async function POST(request: Request, { params }: { params: Promise<{ transactionNo: string }> }) {
  const { transactionNo } = await params;
  return handleCreateSalesDetailRequest(request, transactionNo, salesDetailDependencies());
}
