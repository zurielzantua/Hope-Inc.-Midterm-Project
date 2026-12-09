import { createSessionClient } from '@/lib/auth/server';
import { describeSignedInUser, type SignedInUser } from '@/lib/auth/erp-modules';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

/**
 * Name and email of the signed-in person for the ERP header. Display only:
 * every page still authorizes the request itself. Returns null on any failure.
 */
export async function loadSignedInUser(): Promise<SignedInUser | null> {
  try {
    const session = await createSessionClient();
    const { data, error } = await session.auth.getClaims();
    const userId = data?.claims?.sub;
    if (error || typeof userId !== 'string' || !userId) return null;
    const { url, key } = getSupabaseConfig();
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return null;
    const { data: profile, error: profileError } = await createSupabaseAdminClient(url, secret, key)
      .from('app_user')
      .select('first_name,last_name,email')
      .eq('auth_user_id', userId)
      .maybeSingle();
    if (profileError) return null;
    return describeSignedInUser(profile);
  } catch {
    return null;
  }
}
