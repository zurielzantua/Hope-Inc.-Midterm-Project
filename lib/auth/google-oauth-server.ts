import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { createSessionClient, lookupAccount } from '@/lib/auth/server';
import { readGoogleIdentity, type GoogleCallbackDependencies, type PendingProfileResult } from '@/lib/auth/google-oauth';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

/** Server wiring for the PKCE callback. All decisions live in google-oauth.ts. */
export async function googleCallbackDependencies(): Promise<GoogleCallbackDependencies> {
  const session = await createSessionClient(true);
  return {
    async exchangeCode(code) {
      const { data, error } = await session.auth.exchangeCodeForSession(code);
      if (error || !data.user || !data.session) return null;
      return readGoogleIdentity(data.user);
    },
    lookupAccount,
    async createPendingProfile(identity): Promise<PendingProfileResult> {
      const client = adminClient();
      // Same rules as the registration form: default role User, state pending.
      const role = await client.rpc('default_user_role_id');
      if (role.error || role.data === null || role.data === undefined || !/^\d+$/.test(String(role.data))) return 'failed';
      const { data: profile, error } = await client.from('app_user')
        .insert({ auth_user_id: identity.userId, first_name: identity.firstName, last_name: identity.lastName, email: identity.email })
        .select('auth_user_id, role_id, account_state, is_blocked, is_deleted')
        .single();
      if (error?.code === '23505') return 'duplicate';
      if (error || !profile) return 'failed';
      if (profile.auth_user_id !== identity.userId || String(profile.role_id) !== String(role.data) ||
        profile.account_state !== 'pending' || profile.is_blocked !== false || profile.is_deleted !== false) {
        // Never leave an unexpected profile usable: quarantine it, as registration does.
        await client.from('app_user').update({ is_blocked: true, is_deleted: true }).eq('auth_user_id', identity.userId);
        return 'failed';
      }
      return 'created';
    },
    async markGoogleSetupComplete(userId) {
      const { error } = await adminClient().auth.admin.updateUserById(userId, { app_metadata: { hope_first_password_complete: true } });
      if (error) throw error;
    },
    async refreshSession() {
      const { error } = await session.auth.refreshSession();
      if (error) throw error;
    },
    async deleteAuthUser(userId) {
      const { error } = await adminClient().auth.admin.deleteUser(userId);
      if (error) throw error;
    },
    async signOut() {
      await session.auth.signOut({ scope: 'local' });
    },
  };
}
