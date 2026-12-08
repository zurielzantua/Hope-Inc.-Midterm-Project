import { handleUpdateSalesDetailRequest } from '@/lib/sales-details';
import { salesDetailDependencies } from '@/lib/sales-details-server';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ transactionNo: string; productCode: string }> }) {
  const { transactionNo, productCode } = await params;
  return handleUpdateSalesDetailRequest(request, transactionNo, productCode, salesDetailDependencies());
}
