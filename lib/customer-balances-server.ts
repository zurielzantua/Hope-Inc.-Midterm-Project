import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import type { CustomerBalanceRow } from '@/lib/customer-balances';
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
      !access.modules.some(({ code }) => code === 'sales')) throw new Error('Customer balances are unavailable');
}

function record(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Customer balance row');
  return value as Record<string, unknown>;
}

function balanceText(value: unknown, signed = false): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !(signed ? /^-?\d+\.\d{2}$/ : /^\d+\.\d{2}$/).test(value)) {
    throw new Error('Invalid Customer balance amount');
  }
  return value;
}

export function customerBalanceDependencies() {
  return {
    async getActor() {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Sales permissions are unavailable');
      return access;
    },
    async listCustomerBalances(): Promise<CustomerBalanceRow[]> {
      await requirePaymentManager();
      // S4-DBA-02 contract: one row per Customer; active Sales and receipts only; text totals; NULL balance if any active Sale is unpriced.
      const { data, error } = await adminClient().from('customer_payment_balance')
        .select('custno,sales_total,payments_total,balance').order('custno', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Customer balances are unavailable');
      const rows = data.map((value) => {
        const row = record(value);
        if (typeof row.custno !== 'string') throw new Error('Invalid Customer balance row');
        const salesTotal = balanceText(row.sales_total);
        const paymentsTotal = balanceText(row.payments_total);
        const balance = balanceText(row.balance, true);
        if (!paymentsTotal || (row.sales_total !== null && !salesTotal) ||
            (row.sales_total !== null && !balance) || (row.sales_total === null && row.balance !== null)) {
          throw new Error('Invalid Customer balance row');
        }
        return { customerNo: row.custno, customerName: null, salesTotal, paymentsTotal, balance };
      });
      if (!rows.length) return [];
      const { data: customers, error: customerError } = await adminClient().from('customer')
        .select('custno,custname').in('custno', rows.map(({ customerNo }) => customerNo));
      if (customerError || !Array.isArray(customers)) throw customerError ?? new Error('Customers are unavailable');
      const names = new Map((customers as unknown[]).map((value) => {
        const customer = record(value);
        if (typeof customer.custno !== 'string' || (customer.custname !== null && typeof customer.custname !== 'string')) {
          throw new Error('Invalid Customer record');
        }
        return [customer.custno, customer.custname] as const;
      }));
      return rows.map((row) => ({ ...row, customerName: names.get(row.customerNo) ?? null }));
    },
  };
}
