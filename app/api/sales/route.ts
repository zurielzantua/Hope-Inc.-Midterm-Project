import { handleCreateSaleRequest, handleSalesListRequest } from '@/lib/sales';
import { salesDependencies } from '@/lib/sales-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleSalesListRequest(request, salesDependencies());
}

export async function POST(request: Request) {
  return handleCreateSaleRequest(request, salesDependencies());
}
