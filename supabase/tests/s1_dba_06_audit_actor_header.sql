-- S1-DBA-06 audit actor contract regression test.
-- Run against an isolated Supabase database after all migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s1_dba_06_audit_actor_header.sql
--
-- Checks:
--   * service_role + valid x-hope-actor of an existing app_user -> that user's email
--     (audit_user(), audit_stamp() and the stamp/audit triggers)
--   * anon / authenticated sending x-hope-actor are ignored (no spoofing)
--   * service_role with an invalid uuid, unknown uuid, missing header or
--     malformed headers JSON falls back to system:service_role
--   * a verified JWT user resolves to their own email
--   * audit_actor_label() does not disclose other users' emails
-- Everything rolls back.

\set ON_ERROR_STOP on
BEGIN;

DO $setup$
DECLARE
    v_role_id bigint;
BEGIN
    SELECT role_id INTO v_role_id FROM public.role WHERE role_code = 'user' AND NOT is_deleted;
    IF v_role_id IS NULL THEN
        RAISE EXCEPTION 'the User role fixture is missing';
    END IF;

    INSERT INTO auth.users (id, email) VALUES
        ('a1d6a006-0000-4000-8000-000000000001', 's1dba06-alice@example.test'),
        ('a1d6a006-0000-4000-8000-000000000002', 's1dba06-bob@example.test');

    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state)
    VALUES
        ('a1d6a006-0000-4000-8000-000000000001', 'Alice', 'Actor', 's1dba06-alice@example.test', v_role_id, 'approved'),
        ('a1d6a006-0000-4000-8000-000000000002', 'Bob', 'Bystander', 's1dba06-bob@example.test', v_role_id, 'approved');
END;
$setup$;

CREATE TEMP TABLE s1dba06_probe (
    probe_id   integer PRIMARY KEY,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp      varchar(60)
);
CREATE TRIGGER s1dba06_probe_stamp
    BEFORE INSERT OR UPDATE ON s1dba06_probe
    FOR EACH ROW EXECUTE FUNCTION public.trg_set_stamp();
CREATE TRIGGER s1dba06_probe_audit
    AFTER INSERT OR UPDATE ON s1dba06_probe
    FOR EACH ROW EXECUTE FUNCTION public.trg_audit_log('probe_id');
GRANT ALL ON TABLE s1dba06_probe TO service_role;

-- 1. service_role with a valid header for an existing app_user -> email.
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SELECT set_config('request.headers', '{"x-hope-actor":"a1d6a006-0000-4000-8000-000000000001"}', true);
DO $$
DECLARE
    v_action_by text;
    v_stamp text;
BEGIN
    IF public.audit_user() IS DISTINCT FROM 's1dba06-alice@example.test' THEN
        RAISE EXCEPTION 'service_role header actor not resolved: %', public.audit_user();
    END IF;
    IF public.audit_stamp('EDIT') NOT LIKE 'EDITED s1dba06-alice@example.test %' THEN
        RAISE EXCEPTION 'stamp does not carry the header actor: %', public.audit_stamp('EDIT');
    END IF;

    INSERT INTO s1dba06_probe (probe_id) VALUES (1);
    UPDATE s1dba06_probe SET is_deleted = true WHERE probe_id = 1;
    SELECT action_by, new_values ->> 'stamp' INTO v_action_by, v_stamp
      FROM public.audit_log
     WHERE table_name = 's1dba06_probe' AND record_key = '1'
     ORDER BY audit_id DESC LIMIT 1;
    IF v_action_by IS DISTINCT FROM 's1dba06-alice@example.test'
       OR v_stamp NOT LIKE 'DELETED s1dba06-alice@example.test %' THEN
        RAISE EXCEPTION 'trigger attribution incorrect: %, %', v_action_by, v_stamp;
    END IF;
    IF length(v_stamp) > 60 THEN
        RAISE EXCEPTION 'stamp exceeds VARCHAR(60): %', v_stamp;
    END IF;
END;
$$;

-- 2. service_role fallbacks.
SELECT set_config('request.headers', '{"x-hope-actor":"not-a-uuid"}', true);
DO $$ BEGIN
    IF public.audit_user() <> 'system:service_role' THEN
        RAISE EXCEPTION 'invalid uuid did not fall back: %', public.audit_user();
    END IF;
END $$;

SELECT set_config('request.headers', '{"x-hope-actor":"a1d6a006-0000-4000-8000-0000000000ff"}', true);
DO $$ BEGIN
    IF public.audit_user() <> 'system:service_role' THEN
        RAISE EXCEPTION 'unknown app_user did not fall back: %', public.audit_user();
    END IF;
END $$;

SELECT set_config('request.headers', '{"x-hope-actor":"a1d6a006-0000-4000-8000-000000000001; drop"}', true);
DO $$ BEGIN
    IF public.audit_user() <> 'system:service_role' THEN
        RAISE EXCEPTION 'decorated uuid did not fall back: %', public.audit_user();
    END IF;
END $$;

SELECT set_config('request.headers', '{}', true);
DO $$ BEGIN
    IF public.audit_user() <> 'system:service_role' THEN
        RAISE EXCEPTION 'missing header did not fall back: %', public.audit_user();
    END IF;
END $$;

SELECT set_config('request.headers', 'not json', true);
DO $$ BEGIN
    IF public.audit_user() <> 'system:service_role' THEN
        RAISE EXCEPTION 'malformed headers did not fall back: %', public.audit_user();
    END IF;
END $$;
RESET ROLE;

-- 3. anon cannot spoof via the header.
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT set_config('request.headers', '{"x-hope-actor":"a1d6a006-0000-4000-8000-000000000001"}', true);
DO $$ BEGIN
    IF public.audit_user() <> 'system:anon' THEN
        RAISE EXCEPTION 'anon header spoof was honoured: %', public.audit_user();
    END IF;
    IF public.audit_actor_label('a1d6a006-0000-4000-8000-000000000001') IS NOT NULL THEN
        RAISE EXCEPTION 'anon could read another user''s email';
    END IF;
END $$;
RESET ROLE;

-- 4. authenticated Bob sending Alice's uuid is still recorded as Bob.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1d6a006-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims',
    '{"sub":"a1d6a006-0000-4000-8000-000000000002","role":"authenticated"}', true);
SELECT set_config('request.headers', '{"x-hope-actor":"a1d6a006-0000-4000-8000-000000000001"}', true);
DO $$ BEGIN
    IF public.audit_user() <> 's1dba06-bob@example.test' THEN
        RAISE EXCEPTION 'authenticated header spoof was honoured: %', public.audit_user();
    END IF;
    IF public.audit_actor_label('a1d6a006-0000-4000-8000-000000000001') IS NOT NULL THEN
        RAISE EXCEPTION 'authenticated user could read another user''s email';
    END IF;
END $$;
RESET ROLE;

-- 5. authenticated JWT without an app_user row keeps the uuid (existing behaviour).
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1d6a006-0000-4000-8000-0000000000ee', true);
SELECT set_config('request.jwt.claims',
    '{"sub":"a1d6a006-0000-4000-8000-0000000000ee","role":"authenticated"}', true);
DO $$ BEGIN
    IF public.audit_user() <> 'a1d6a006-0000-4000-8000-0000000000ee' THEN
        RAISE EXCEPTION 'JWT user without profile not kept as uuid: %', public.audit_user();
    END IF;
END $$;
RESET ROLE;

ROLLBACK;
