import { handleCreatePaymentRequest, handleListPaymentsRequest } from '@/lib/payments';
import { paymentDependencies } from '@/lib/payments-server';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ transactionNo: string }> }) {
  const { transactionNo } = await params;
  return handleListPaymentsRequest(transactionNo, paymentDependencies());
}

export async function POST(request: Request, { params }: { params: Promise<{ transactionNo: string }> }) {
  const { transactionNo } = await params;
  return handleCreatePaymentRequest(request, transactionNo, paymentDependencies());
}
