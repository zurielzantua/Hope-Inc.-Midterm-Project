import { handleUpdateSaleRequest } from '@/lib/sales';
import { salesDependencies } from '@/lib/sales-server';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ transactionNo: string }> }) {
  const { transactionNo } = await params;
  return handleUpdateSaleRequest(request, transactionNo, salesDependencies());
}
