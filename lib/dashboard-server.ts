import { isDashboardManager, summarizeSaleBalances, type DashboardStatAccess, type DashboardStatKey } from '@/lib/dashboard';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

const BALANCE_PAGE_SIZE = 1000;

function mayReadBalances(access: DashboardStatAccess | undefined) {
  return Boolean(access && isDashboardManager(access.role ?? '') && access.modules.some(({ code }) => code === 'sales'));
}

// Server-only live figures. Callers must pass only stats the verified user may see (see
// visibleDashboardStats); only counts and the revenue total leave the server, never rows.
// Balance-derived stats re-check the manager + Sales gate here as defence in depth.
export function dashboardStatCounter(access?: DashboardStatAccess) {
  let client: ReturnType<typeof createSupabaseAdminClient> | null = null;
  const admin = () => (client ??= adminClient());
  let balances: ReturnType<typeof summarizeSaleBalances> | null = null;
  let balancesPromise: Promise<ReturnType<typeof summarizeSaleBalances>> | null = null;

  async function loadSaleBalances() {
    const rows: unknown[] = [];
    for (let from = 0; ; from += BALANCE_PAGE_SIZE) {
      const { data, error } = await admin().from('sales_payment_balance')
        .select('transno,sales_total,balance')
        .order('transno', { ascending: true })
        .range(from, from + BALANCE_PAGE_SIZE - 1);
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error('Invalid sale balance result');
      rows.push(...data);
      if (data.length < BALANCE_PAGE_SIZE) return summarizeSaleBalances(rows);
    }
  }

  async function saleBalances() {
    if (!mayReadBalances(access)) throw new Error('Sale balances are unavailable');
    if (balances) return balances;
    balancesPromise ??= loadSaleBalances().then((summary) => (balances = summary));
    return balancesPromise;
  }

  return async function countStat(key: DashboardStatKey): Promise<number | string> {
    if (key === 'openOrders' || key === 'revenue') {
      const summary = await saleBalances();
      const value = key === 'openOrders' ? summary.openOrders : summary.revenue;
      if (value === null) throw new Error('Sale balances include unpriced sales');
      return value;
    }
    let query;
    switch (key) {
      case 'customers':
        query = admin().from('customer').select('custno', { count: 'exact', head: true }).eq('is_deleted', false);
        break;
      case 'products':
        query = admin().from('product').select('prodcode', { count: 'exact', head: true }).eq('is_deleted', false);
        break;
      case 'employees':
        query = admin().from('employee').select('empno', { count: 'exact', head: true })
          .eq('is_deleted', false)
          .is('sepdate', null);
        break;
      case 'sales':
        query = admin().from('sales').select('transno', { count: 'exact', head: true }).eq('is_deleted', false);
        break;
      default:
        throw new Error('Unknown dashboard stat');
    }
    const { count, error } = await query;
    if (error) throw error;
    if (typeof count !== 'number') throw new Error('Invalid dashboard count');
    return count;
  };
}
