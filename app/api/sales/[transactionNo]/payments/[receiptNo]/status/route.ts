import { handlePaymentStatusRequest } from '@/lib/payments';
import { paymentDependencies } from '@/lib/payments-server';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ transactionNo: string; receiptNo: string }> },
) {
  const { transactionNo, receiptNo } = await params;
  return handlePaymentStatusRequest(request, transactionNo, receiptNo, paymentDependencies());
}
