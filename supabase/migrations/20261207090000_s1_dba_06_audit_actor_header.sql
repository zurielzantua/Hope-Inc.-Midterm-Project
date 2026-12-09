-- S1-DBA-06 follow-up: record the logged-in ERP user, not system:service_role.
--
-- Business writes run through the server-side service-role Supabase client,
-- so auth.uid() is NULL inside those requests and every stamp/audit row used
-- to read "system:service_role". The audit actor contract is:
--
--   * The application server sends the HTTP header  x-hope-actor: <auth uuid>
--     on service-role requests made for a logged-in user. The uuid comes only
--     from the server-verified session (never from request body/query/client
--     headers). Without a verified session the header is omitted.
--   * PostgREST exposes request headers as the JSON setting request.headers.
--
-- public.audit_user() resolution order:
--   1. auth.uid() is set (verified JWT)             -> readable identity of
--      that user (app_user.email), or the uuid when no app_user row exists.
--   2. current_user = 'service_role' AND x-hope-actor is a well-formed uuid
--      that matches an existing app_user            -> that user's email.
--   3. otherwise                                     -> system:<role> (unchanged).
--
-- The header is ignored for every role except service_role, so anon and
-- authenticated callers cannot spoof another identity by sending it.
--
-- Readable identity: app_user has no username column, so the email is used.
-- It is truncated to 50 characters to fit audit_log.action_by VARCHAR(50);
-- audit_stamp() keeps its existing format and 36-character actor limit so
-- stamps stay within VARCHAR(60), e.g. "EDIT user1@hope.test 20261207 13:01".
--
-- Forward-only: earlier migrations are not edited. audit_stamp(),
-- trg_set_stamp() and trg_audit_log() already call public.audit_user(), so no
-- trigger needs to change.

-- Lookup helper. SECURITY DEFINER so it can read app_user regardless of the
-- caller's RLS/grants (triggers fire for anon, authenticated, service_role and
-- auth admin roles). It refuses to disclose another user's email unless the
-- caller is the verified user itself or the session role is service_role, so
-- calling it directly cannot be used to enumerate accounts.
CREATE OR REPLACE FUNCTION public.audit_actor_label(p_auth_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT left(u.email::text, 50)
      FROM public.app_user AS u
     WHERE p_auth_user_id IS NOT NULL
       AND u.auth_user_id = p_auth_user_id
       AND (
            p_auth_user_id = auth.uid()
            OR current_setting('role', true) = 'service_role'
       );
$$;

REVOKE ALL ON FUNCTION public.audit_actor_label(UUID) FROM PUBLIC, anon, authenticated, service_role;
-- Every role that can write an audited table must be able to resolve its own
-- identity through audit_user(); the function body limits what is disclosed.
GRANT EXECUTE ON FUNCTION public.audit_actor_label(UUID) TO PUBLIC;

COMMENT ON FUNCTION public.audit_actor_label(UUID) IS
'S1-DBA-06: returns app_user.email (max 50 chars) for the given auth user only when it is the verified auth.uid() or the session role is service_role; NULL otherwise.';

-- SECURITY INVOKER on purpose: current_user must be the real calling role so
-- the service_role check cannot be satisfied by anyone else.
CREATE OR REPLACE FUNCTION public.audit_user()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_header_text TEXT;
    v_actor_text TEXT;
    v_actor UUID;
    v_label TEXT;
BEGIN
    -- 1. Verified JWT user.
    IF v_uid IS NOT NULL THEN
        RETURN COALESCE(public.audit_actor_label(v_uid), v_uid::text);
    END IF;

    -- 2. Trusted server acting for a verified user (service_role only).
    IF current_user = 'service_role' THEN
        v_header_text := NULLIF(current_setting('request.headers', true), '');
        IF v_header_text IS NOT NULL THEN
            BEGIN
                v_actor_text := btrim(v_header_text::json ->> 'x-hope-actor');
            EXCEPTION WHEN others THEN
                v_actor_text := NULL;  -- malformed headers JSON: ignore it
            END;

            IF v_actor_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
                v_actor := v_actor_text::uuid;
                v_label := public.audit_actor_label(v_actor);
                IF v_label IS NOT NULL THEN
                    RETURN v_label;
                END IF;
            END IF;
        END IF;

        RETURN 'system:service_role';
    END IF;

    -- 3. Unchanged system fallback.
    RETURN 'system:' || left(current_user::text, 43);
END;
$$;

COMMENT ON FUNCTION public.audit_user() IS
'S1-DBA-06: verified auth.uid() user (email) first; for service_role only, the x-hope-actor request header when it is a valid uuid of an existing app_user (email); otherwise system:<role>. The header is ignored for all other roles.';

-- Rollback (forward-only projects should apply a new migration instead):
--   re-apply the audit_user() body from 20261104000002_hope_authenticated_audit_user.sql
--   and DROP FUNCTION public.audit_actor_label(UUID);
