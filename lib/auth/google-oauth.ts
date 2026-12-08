import { accountDecision } from '@/lib/auth/core';
import { resolveRedirect } from '@/lib/auth/request-origin';

/**
 * "Continue with Google" (guide Fig. 3). Pure decision logic shared by the
 * OAuth start route, the PKCE callback route and the sign-in page, so it can be
 * unit-tested without Supabase or Google.
 *
 * Rules (the same as registration and password login):
 * - a Google identity with no HOPE account becomes a new User in the pending
 *   state; nobody is approved automatically;
 * - pending, blocked, deleted and not-yet-set-up accounts are refused with the
 *   same wording as the password login, and the OAuth session is signed out.
 */

type Account = Parameters<typeof accountDecision>[0];

export type GoogleIdentity = {
  userId: string;
  email: string | null;
  firstName: string;
  lastName: string;
  /** True only when the Auth user was created by the Google provider. */
  createdByGoogle: boolean;
};

export type PendingProfileResult = 'created' | 'duplicate' | 'failed';

export type GoogleCallbackDependencies = {
  exchangeCode: (code: string) => Promise<GoogleIdentity | null>;
  lookupAccount: (userId: string) => Promise<Account>;
  createPendingProfile: (identity: GoogleIdentity & { email: string }) => Promise<PendingProfileResult>;
  markGoogleSetupComplete: (userId: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  deleteAuthUser: (userId: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export type GoogleAuthNotice =
  | 'google-unavailable'
  | 'google-cancelled'
  | 'google-failed'
  | 'google-registered'
  | 'google-email-in-use'
  | 'pending'
  | 'blocked'
  | 'setup-required'
  | 'denied';

export type GoogleCallbackResult = { outcome: 'signed-in'; redirectTo: '/erp' } | { outcome: GoogleAuthNotice; redirectTo: string };

/** Messages shown on the sign-in panel after a redirect back from Google. */
export const googleAuthMessages: Record<GoogleAuthNotice, { tone: 'error' | 'status'; text: string }> = {
  'google-unavailable': { tone: 'error', text: 'Google sign-in is not configured for this system. Use your email and password.' },
  'google-cancelled': { tone: 'error', text: 'Google sign-in was cancelled.' },
  'google-failed': { tone: 'error', text: 'Google sign-in is temporarily unavailable. Please try again later.' },
  'google-registered': { tone: 'status', text: 'Registration submitted. An admin must approve your account before you can sign in.' },
  'google-email-in-use': { tone: 'error', text: 'An account with this email already exists. Sign in with your email and password.' },
  pending: { tone: 'error', text: 'Your account is awaiting approval.' },
  blocked: { tone: 'error', text: 'Your account is blocked. Contact an administrator.' },
  'setup-required': { tone: 'error', text: 'First-password setup is required. Contact an administrator.' },
  denied: { tone: 'error', text: 'Your account cannot access the ERP.' },
};

export function readGoogleAuthNotice(value: string | null | undefined): GoogleAuthNotice | null {
  return value && Object.prototype.hasOwnProperty.call(googleAuthMessages, value) ? value as GoogleAuthNotice : null;
}

/** Google sign-in is opt-in: the button is disabled unless the deployment turns it on. */
export function isGoogleAuthEnabled(flag: string | undefined) {
  return flag === 'true';
}

const MAX_NAME = 100;

function clean(value: unknown) {
  return typeof value === 'string' ? Array.from(value.trim()).slice(0, MAX_NAME).join('') : '';
}

/** Builds the HOPE identity from a Supabase Auth user returned by the code exchange. */
export function readGoogleIdentity(user: unknown): GoogleIdentity | null {
  if (!user || typeof user !== 'object' || Array.isArray(user)) return null;
  const authUser = user as { id?: unknown; email?: unknown; app_metadata?: unknown; user_metadata?: unknown };
  if (typeof authUser.id !== 'string' || !authUser.id) return null;
  const appMetadata = authUser.app_metadata && typeof authUser.app_metadata === 'object' ? authUser.app_metadata as Record<string, unknown> : {};
  const metadata = authUser.user_metadata && typeof authUser.user_metadata === 'object' ? authUser.user_metadata as Record<string, unknown> : {};
  const email = typeof authUser.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authUser.email.trim())
    ? authUser.email.trim().toLowerCase() : null;
  const fullName = clean(metadata.full_name) || clean(metadata.name);
  // Google can send only a display name. "Last, First" (common for school accounts) is split at
  // the comma; otherwise the first word is the first name and the rest is the last name.
  const commaAt = fullName.indexOf(',');
  const [firstFromFull, lastFromFull] = commaAt > 0
    ? [fullName.slice(commaAt + 1), fullName.slice(0, commaAt)]
    : [fullName.split(/\s+/)[0] ?? '', fullName.split(/\s+/).slice(1).join(' ')];
  const firstName = clean(metadata.given_name) || clean(firstFromFull) || clean(email?.split('@')[0]);
  const lastName = clean(metadata.family_name) || clean(lastFromFull) || 'Google';
  return { userId: authUser.id, email, firstName, lastName, createdByGoogle: appMetadata.provider === 'google' };
}

const notice = (outcome: GoogleAuthNotice): GoogleCallbackResult => ({ outcome, redirectTo: `/?auth=${outcome}` });

/**
 * Absolute URL the Google callback redirects to. The session cookie is set on the host Google
 * returned to, which is the configured app URL (HOPE_APP_URL builds the callback address), so the
 * redirect must stay on that origin. The request URL is only a fallback: behind `next start` or a
 * proxy it can name a different host (e.g. localhost instead of 127.0.0.1) that has no session.
 */
export function googleCallbackRedirect(path: string, requestUrl: string, configuredAppUrl: string | undefined) {
  let base = new URL(requestUrl).origin;
  if (configuredAppUrl) {
    try {
      const configured = new URL(configuredAppUrl);
      if (configured.protocol === 'https:' || configured.protocol === 'http:') base = configured.origin;
    } catch { /* keep the request origin */ }
  }
  return new URL(path, base);
}

/**
 * Starts the OAuth redirect. The form POST must come from this site (blocks
 * login CSRF), and the callback URL is built only from a trusted origin.
 * Returns the absolute or app-relative location to redirect the browser to.
 */
export async function startGoogleSignIn(
  request: Request,
  deps: { enabled: boolean; appUrl: string | undefined; signInWithOAuth: (redirectTo: string) => Promise<string | null> },
): Promise<string> {
  if (!deps.enabled) return '/?auth=google-unavailable';
  const target = resolveRedirect(request, deps.appUrl, '/auth/callback');
  if (!target.ok) return '/?auth=google-failed';
  try {
    const providerUrl = await deps.signInWithOAuth(target.redirectTo);
    // Supabase returns its own authorize URL (https, or http on a local stack).
    const allowed = typeof providerUrl === 'string' &&
      (providerUrl.startsWith('https://') || providerUrl.startsWith('http://127.0.0.1:') || providerUrl.startsWith('http://localhost:'));
    return allowed ? providerUrl : '/?auth=google-failed';
  } catch {
    return '/?auth=google-failed';
  }
}

async function refuse(deps: GoogleCallbackDependencies, outcome: GoogleAuthNotice) {
  await deps.signOut().catch(() => {});
  return notice(outcome);
}

export async function handleGoogleCallback(
  input: { enabled: boolean; code: string | null; error: string | null },
  deps: GoogleCallbackDependencies,
): Promise<GoogleCallbackResult> {
  if (!input.enabled) return notice('google-unavailable');
  if (input.error || !input.code) return notice('google-cancelled');

  let identity: GoogleIdentity | null;
  try { identity = await deps.exchangeCode(input.code); } catch { return refuse(deps, 'google-failed'); }
  if (!identity) return refuse(deps, 'google-failed');

  try {
    let account = await deps.lookupAccount(identity.userId);

    if (!account) {
      // Only an identity that Google itself created may become a new HOPE account.
      if (!identity.createdByGoogle || !identity.email || !identity.firstName) return refuse(deps, 'denied');
      const created = await deps.createPendingProfile({ ...identity, email: identity.email });
      if (created === 'duplicate') {
        await deps.signOut().catch(() => {});
        // The Google identity was not linked to the existing account; remove the orphan Auth user.
        await deps.deleteAuthUser(identity.userId).catch(() => {});
        return notice('google-email-in-use');
      }
      if (created !== 'created') return refuse(deps, 'google-failed');
      // A Google account has no HOPE password to set; it still waits for approval.
      await deps.markGoogleSetupComplete(identity.userId).catch(() => {});
      return refuse(deps, 'google-registered');
    }

    let decision = accountDecision(account);
    if (decision === 'setup-unavailable' && identity.createdByGoogle) {
      // Repair a Google-created account whose setup marker could not be written at registration.
      await deps.markGoogleSetupComplete(identity.userId);
      account = await deps.lookupAccount(identity.userId);
      decision = accountDecision(account);
      if (decision === 'allowed') await deps.refreshSession();
    }

    if (decision === 'allowed') return { outcome: 'signed-in', redirectTo: '/erp' };
    if (decision === 'pending' || decision === 'blocked' || decision === 'setup-required' || decision === 'denied') return refuse(deps, decision);
    return refuse(deps, 'google-failed');
  } catch {
    return refuse(deps, 'google-failed');
  }
}
