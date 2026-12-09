import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import type { PaymentInput, PaymentRow, PaymentSale } from '@/lib/payments';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

async function requirePaymentManager() {
  const access = await loadCurrentErpModules();
  if (!access || access.unavailable || (access.role !== 'admin' && access.role !== 'superadmin') ||
      !access.modules.some(({ code }) => code === 'sales')) {
    throw new Error('Payments are available only to Admins and Superadmins with Sales access');
  }
  return access;
}

function record(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid database row');
  return value as Record<string, unknown>;
}

function text(value: unknown) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value.toFixed(2);
  throw new Error('Invalid Payment record');
}

function nullableText(value: unknown) {
  return value === null ? null : text(value);
}

function amount(value: unknown, signed = false): string | null {
  if (value === null) return null;
  const raw = typeof value === 'number' && Number.isFinite(value) ? value.toFixed(2) : value;
  if (typeof raw !== 'string' || !/^-?\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error('Invalid payment balance');
  const negative = raw.startsWith('-');
  if (negative && !signed) throw new Error('Invalid payment amount');
  const unsigned = negative ? raw.slice(1) : raw;
  const [rawWhole, fraction = ''] = unsigned.split('.');
  const whole = rawWhole.replace(/^0+(?=\d)/, '');
  return `${negative ? '-' : ''}${whole}.${fraction.padEnd(2, '0')}`;
}

function mapPayment(value: unknown): PaymentRow {
  const row = record(value);
  if (typeof row.orno !== 'string' || typeof row.is_deleted !== 'boolean' ||
      (row.paydate !== null && typeof row.paydate !== 'string') ||
      (row.stamp !== null && typeof row.stamp !== 'string')) throw new Error('Invalid Payment record');
  const paymentAmount = amount(row.amount, true);
  return {
    receiptNo: row.orno,
    paymentDate: row.paydate,
    amount: paymentAmount,
    recordStatus: row.is_deleted ? 'inactive' : 'active',
    stamp: row.stamp,
  };
}

export function paymentDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor() {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Sales permissions are unavailable');
      return access;
    },
    async getSale(transactionNo: string): Promise<PaymentSale | null> {
      await requirePaymentManager();
      const { data: saleData, error: saleError } = await adminClient().from('sales')
        .select('transno,salesdate,custno,is_deleted,stamp').eq('transno', transactionNo).maybeSingle();
      if (saleError) throw saleError;
      if (!saleData) return null;
      const row = record(saleData);
      if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Sale record');
      const customerNo = typeof row.custno === 'string' ? row.custno : null;
      const [customerResult, balanceResult] = await Promise.all([
        customerNo ? adminClient().from('customer').select('custname').eq('custno', customerNo).maybeSingle() : Promise.resolve({ data: null, error: null }),
        // S4-DBA-02 contract: one active-Sale row, text amounts, active receipts only, NULL balance for unpriced Sales.
        row.is_deleted ? Promise.resolve({ data: null, error: null }) : adminClient().from('sales_payment_balance')
          .select('transno,sales_total,payments_total,balance').eq('transno', transactionNo).maybeSingle(),
      ]);
      if (customerResult.error) throw customerResult.error;
      if (balanceResult.error) throw balanceResult.error;
      if (!row.is_deleted && !balanceResult.data) throw new Error('Payment balance view is unavailable for this Sale');
      const balanceRow = balanceResult.data ? record(balanceResult.data) : null;
      const salesTotal = balanceRow ? amount(balanceRow.sales_total) : null;
      const paymentsTotal = balanceRow ? amount(balanceRow.payments_total) : null;
      const remaining = balanceRow ? amount(balanceRow.balance, true) : null;
      if (balanceRow && (balanceRow.transno !== transactionNo ||
          (balanceRow.sales_total !== null && !salesTotal) || !paymentsTotal ||
          (balanceRow.balance !== null && !remaining))) throw new Error('Invalid payment balance result');
      return {
        transactionNo,
        salesDate: typeof row.salesdate === 'string' ? row.salesdate : null,
        customerNo,
        customerName: customerResult.data && typeof customerResult.data.custname === 'string' ? customerResult.data.custname : null,
        salesTotal,
        paymentsTotal,
        balance: remaining,
        recordStatus: row.is_deleted ? 'inactive' : 'active',
        stamp: typeof row.stamp === 'string' ? row.stamp : null,
      };
    },
    async listPayments(transactionNo: string): Promise<PaymentRow[]> {
      await requirePaymentManager();
      const { data, error } = await adminClient().from('payment')
        .select('orno,paydate,amount,is_deleted,stamp').eq('transno', transactionNo)
        .order('paydate', { ascending: false }).order('orno', { ascending: false });
      if (error || !Array.isArray(data)) throw error ?? new Error('Payment rows are unavailable');
      return data.map(mapPayment);
    },
    async createPayment(transactionNo: string, input: PaymentInput) {
      await requirePaymentManager();
      const { data: activeSale, error: saleError } = await adminClient().from('sales_active')
        .select('transno').eq('transno', transactionNo).maybeSingle();
      if (saleError) throw saleError;
      if (!activeSale) throw { code: '23514', message: 'active_parent_required' };
      const { error } = await adminClient().from('payment').insert({
        orno: input.receiptNo,
        paydate: input.paymentDate,
        amount: input.amount,
        transno: transactionNo,
      });
      if (error) throw error;
    },
    async updatePaymentStatus(transactionNo: string, receiptNo: string, isDeleted: boolean) {
      await requirePaymentManager();
      if (!isDeleted) {
        const { data: activeSale, error: saleError } = await adminClient().from('sales_active')
          .select('transno').eq('transno', transactionNo).maybeSingle();
        if (saleError) throw saleError;
        if (!activeSale) throw { code: '23514', message: 'active_parent_required' };
      }
      const { data, error } = await adminClient().from('payment')
        .update({ is_deleted: isDeleted })
        .eq('transno', transactionNo)
        .eq('orno', receiptNo)
        .eq('is_deleted', !isDeleted)
        .select('orno')
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  };
}
