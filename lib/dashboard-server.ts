import type { DashboardStatKey } from '@/lib/dashboard';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

// Server-only live counts. Callers must pass only stats for modules the verified user may use
// (see visibleDashboardStats); only counts leave the server, never rows.
export function dashboardStatCounter() {
  let client: ReturnType<typeof createSupabaseAdminClient> | null = null;
  const admin = () => (client ??= adminClient());
  return async function countStat(key: DashboardStatKey): Promise<number> {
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
