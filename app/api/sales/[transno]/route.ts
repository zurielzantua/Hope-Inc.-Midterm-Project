import { handleUpdateSaleRequest } from '@/lib/sales';
import { salesDependencies } from '@/lib/sales-server';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ transno: string }> }) {
  const { transno } = await params;
  return handleUpdateSaleRequest(request, transno, salesDependencies());
}
