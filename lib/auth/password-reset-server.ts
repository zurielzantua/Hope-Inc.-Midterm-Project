import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { createSessionClient } from '@/lib/auth/server';
import { createSupabasePublicServerClient } from '@/lib/supabase/server';

const RECOVERY_COOKIE = 'hope_password_recovery';
const RECOVERY_TTL_SECONDS = 15 * 60;

type RecoveryProof = { sub: string; sessionId: string; expiresAt: number };

function isSessionError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const authError = error as { status?: unknown; code?: unknown };
  return [400, 401, 403].includes(Number(authError.status)) || authError.code === 'session_not_found';
}

function isSessionNotFound(error: unknown) {
  return !!error && typeof error === 'object' && (error as { code?: unknown }).code === 'session_not_found';
}

function isWeakPasswordError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const authError = error as { status?: unknown; code?: unknown };
  return Number(authError.status) === 422 || authError.code === 'weak_password';
}

function recoverySigningSecret() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return secret;
}

function signRecoveryPayload(payload: string) {
  return createHmac('sha256', recoverySigningSecret())
    .update('hope-password-recovery-v1.')
    .update(payload)
    .digest('base64url');
}

function parseRecoveryProof(value: string | undefined): RecoveryProof | null {
  if (!value) return null;
  const [payload, signature, extra] = value.split('.');
  if (!payload || !signature || extra !== undefined) return null;

  const expected = Buffer.from(signRecoveryPayload(payload), 'base64url');
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const proof = parsed as Record<string, unknown>;
    if (typeof proof.sub !== 'string' || !proof.sub ||
        typeof proof.sessionId !== 'string' || !proof.sessionId ||
        typeof proof.expiresAt !== 'number' || !Number.isSafeInteger(proof.expiresAt) ||
        proof.expiresAt <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { sub: proof.sub, sessionId: proof.sessionId, expiresAt: proof.expiresAt };
  } catch {
    return null;
  }
}

async function clearRecoveryProof() {
  const store = await cookies();
  store.delete(RECOVERY_COOKIE);
}

async function saveRecoveryProof(sub: string, sessionId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + RECOVERY_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ sub, sessionId, expiresAt }), 'utf8').toString('base64url');
  const value = `${payload}.${signRecoveryPayload(payload)}`;
  const store = await cookies();
  store.set(RECOVERY_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: RECOVERY_TTL_SECONDS,
  });
}

async function verifiedRecoveryUser(client: Awaited<ReturnType<typeof createSessionClient>>) {
  const store = await cookies();
  const proof = parseRecoveryProof(store.get(RECOVERY_COOKIE)?.value);
  if (!proof) return null;

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) {
    if (isSessionError(userError)) return null;
    throw userError;
  }
  if (!userData.user || userData.user.id !== proof.sub) return null;

  const { data: claimsData, error: claimsError } = await client.auth.getClaims();
  if (claimsError) {
    if (isSessionError(claimsError)) return null;
    throw claimsError;
  }
  const claims = claimsData?.claims as { sub?: unknown; session_id?: unknown } | undefined;
  if (claims?.sub !== proof.sub || claims.session_id !== proof.sessionId) return null;
  return userData.user;
}

export function passwordResetDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async requestReset(email: string, redirectTo: string) {
      const { error } = await createSupabasePublicServerClient().auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
    },
    async verifyRecovery(tokenHash: string, type: 'recovery') {
      const client = await createSessionClient(true);
      await clearRecoveryProof();
      const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) throw error;
      if (!data.session) return false;
      if (!data.user) {
        const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
        if (signOutError) throw signOutError;
        return false;
      }

      const { data: verified, error: verificationError } = await client.auth.getUser();
      if (verificationError || verified.user?.id !== data.user.id) {
        const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
        if (signOutError) throw signOutError;
        if (verificationError) throw verificationError;
        return false;
      }

      const { data: claimsData, error: claimsError } = await client.auth.getClaims(data.session.access_token);
      if (claimsError) {
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
        if (isSessionError(claimsError)) return false;
        throw claimsError;
      }
      const claims = claimsData?.claims as { sub?: unknown; session_id?: unknown } | undefined;
      if (claims?.sub !== verified.user.id || typeof claims.session_id !== 'string' || !claims.session_id) {
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
        return false;
      }
      try {
        await saveRecoveryProof(verified.user.id, claims.session_id);
      } catch (proofError) {
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
        throw proofError;
      }
      return true;
    },
    async getRecoveryUser() {
      const client = await createSessionClient();
      return Boolean(await verifiedRecoveryUser(client));
    },
    async completeReset(password: string) {
      const client = await createSessionClient(true);
      if (!await verifiedRecoveryUser(client)) {
        return { updated: false as const, reason: 'unauthenticated' as const };
      }

      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) {
        if (isWeakPasswordError(updateError)) return { updated: false as const, reason: 'weak-password' as const };
        if (isSessionError(updateError)) return { updated: false as const, reason: 'unauthenticated' as const };
        throw updateError;
      }

      // A new password must end every session of the account, not just this
      // browser: scope 'global' revokes all sessions and their refresh tokens,
      // so a session on another device (or a stolen one) stops working.
      let signedOut: boolean;
      try {
        const { error: signOutError } = await client.auth.signOut({ scope: 'global' });
        signedOut = !signOutError || isSessionNotFound(signOutError);
      } catch (error) {
        signedOut = isSessionNotFound(error);
      }
      if (!signedOut) {
        // Still end this browser's session so the reset page cannot be reused.
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      await clearRecoveryProof().catch(() => {});
      return { updated: true as const, signedOut };
    },
  };
}
