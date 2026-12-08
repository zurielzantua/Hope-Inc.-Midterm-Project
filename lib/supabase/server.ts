import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

// Public, anonymous queries only. Cookie-based authenticated sessions belong to DEV-03.
export function createSupabasePublicServerClient() {
  const { url, key } = getSupabaseConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

// AUDIT ACTOR CONTRACT (S1-DBA-06 / S4-DEV-08): every service-role request made while a
// user is signed in carries `x-hope-actor: <auth user uuid>`, so public.audit_user() can
// stamp and audit the real user instead of `system:service_role`.
// - The uuid comes ONLY from the server-verified session (Supabase Auth getUser() on the
//   request cookies). Request bodies, query strings and client headers are never used, and
//   any x-hope-actor value already on an outgoing request is removed first.
// - With no verified session (or outside a request, e.g. build time), the header is omitted.
// - The session lookup uses the cookie session client (publishable key), never this admin
//   client, so resolving the actor cannot recurse into itself.
export const AUDIT_ACTOR_HEADER = "x-hope-actor";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ActorResolver = () => Promise<string | null>;

async function verifiedSessionActorId(): Promise<string | null> {
  try {
    const { createSessionClient } = await import("@/lib/auth/server");
    const client = await createSessionClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user) return null;
    return data.user.id;
  } catch {
    // No request scope (cookies() unavailable) or Auth unreachable: omit the header.
    return null;
  }
}

// One verified lookup per incoming request: memoised on that request's cookie store.
const actorByRequest = new WeakMap<object, Promise<string | null>>();

async function currentRequestActorId(): Promise<string | null> {
  let store: object;
  try {
    const { cookies } = await import("next/headers");
    store = await cookies();
  } catch {
    return null;
  }
  let pending = actorByRequest.get(store);
  if (!pending) {
    pending = verifiedSessionActorId();
    actorByRequest.set(store, pending);
  }
  return pending;
}

export function withAuditActorHeader(
  baseFetch: typeof fetch,
  resolveActorId: ActorResolver = currentRequestActorId,
): typeof fetch {
  return async (input, init) => {
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.delete(AUDIT_ACTOR_HEADER);
    let actorId: string | null = null;
    try { actorId = await resolveActorId(); } catch { actorId = null; }
    if (actorId && UUID.test(actorId)) headers.set(AUDIT_ACTOR_HEADER, actorId.toLowerCase());
    return baseFetch(input, { ...init, headers, cache: "no-store" });
  };
}

export function createSupabaseAdminClient(url: string, secretKey: string, publicKey?: string) {
  if (!secretKey || secretKey === publicKey || secretKey.startsWith("sb_publishable_")) {
    throw new Error("A server-only Supabase secret key is required.");
  }

  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: withAuditActorHeader((input, init) => fetch(input, init)) },
  });
}
