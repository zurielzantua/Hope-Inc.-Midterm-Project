import { NextResponse } from 'next/server';
import { createSessionClient } from '@/lib/auth/server';
import { isGoogleAuthEnabled, startGoogleSignIn } from '@/lib/auth/google-oauth';

export async function POST(request: Request) {
  const location = await startGoogleSignIn(request, {
    enabled: isGoogleAuthEnabled(process.env.NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED),
    appUrl: process.env.HOPE_APP_URL,
    signInWithOAuth: async (redirectTo) => {
      // The cookie client stores the PKCE code verifier for /auth/callback.
      const client = await createSessionClient(true);
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
      return data.url ?? null;
    },
  });
  const response = NextResponse.redirect(new URL(location, request.url), 303);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
