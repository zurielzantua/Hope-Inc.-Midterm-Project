import { NextResponse } from 'next/server';
import { googleCallbackRedirect, handleGoogleCallback, isGoogleAuthEnabled } from '@/lib/auth/google-oauth';
import { googleCallbackDependencies } from '@/lib/auth/google-oauth-server';

export const dynamic = 'force-dynamic';

/** PKCE callback for "Continue with Google": exchanges the code, then applies the HOPE account rules. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const enabled = isGoogleAuthEnabled(process.env.NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED);
  let redirectTo = '/?auth=google-failed';
  try {
    const result = await handleGoogleCallback(
      { enabled, code: url.searchParams.get('code'), error: url.searchParams.get('error') },
      enabled ? await googleCallbackDependencies() : unavailableDependencies,
    );
    redirectTo = result.redirectTo;
  } catch { /* fall through to the generic failure notice */ }
  const response = NextResponse.redirect(googleCallbackRedirect(redirectTo, request.url, process.env.HOPE_APP_URL), 303);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

const refuse = async () => { throw new Error('Google sign-in is disabled'); };
const unavailableDependencies = {
  exchangeCode: refuse, lookupAccount: refuse, createPendingProfile: refuse, markGoogleSetupComplete: refuse,
  refreshSession: refuse, deleteAuthUser: refuse, signOut: async () => {},
};
