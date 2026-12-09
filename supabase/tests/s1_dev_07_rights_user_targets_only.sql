-- S1-DEV-07 Rights target test (Student Guide §3.8: Rights is a User action).
-- Run against a Supabase database after all migrations (needs S1-DBA-03
-- user_module_access and 20261208140000_s1_dev_07_rights_user_targets_only):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s1_dev_07_rights_user_targets_only.sql
--
-- Checks:
--   * the Superadmin and an Admin can still read and save a User's rights
--     and module access
--   * neither can read or save rights or module access of an Admin or a
--     Superadmin (42501 rights_access_denied), and refusals write no audit
-- Everything rolls back.

\set ON_ERROR_STOP on
BEGIN;

DO $setup$
DECLARE
    v_user BIGINT := (SELECT role_id FROM public.role WHERE role_code = 'user' AND NOT is_deleted);
    v_admin BIGINT := (SELECT role_id FROM public.role WHERE role_code = 'admin' AND NOT is_deleted);
    v_superadmin BIGINT := (SELECT role_id FROM public.role WHERE role_code = 'superadmin' AND NOT is_deleted);
BEGIN
    INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
        ('d0e07140-0000-4000-8000-00000000000a', 's1dev07t-admin@example.test', '{"hope_first_password_complete": true}'),
        ('d0e07140-0000-4000-8000-00000000000b', 's1dev07t-admin2@example.test', '{"hope_first_password_complete": true}'),
        ('d0e07140-0000-4000-8000-00000000000c', 's1dev07t-user@example.test', '{"hope_first_password_complete": true}'),
        ('d0e07140-0000-4000-8000-00000000000d', 's1dev07t-super@example.test', '{"hope_first_password_complete": true}');
    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state) VALUES
        ('d0e07140-0000-4000-8000-00000000000a', 'Ada', 'Admin', 's1dev07t-admin@example.test', v_admin, 'approved'),
        ('d0e07140-0000-4000-8000-00000000000b', 'Abe', 'Admin', 's1dev07t-admin2@example.test', v_admin, 'approved'),
        ('d0e07140-0000-4000-8000-00000000000c', 'Uma', 'User', 's1dev07t-user@example.test', v_user, 'approved'),
        ('d0e07140-0000-4000-8000-00000000000d', 'Sam', 'Super', 's1dev07t-super@example.test', v_superadmin, 'approved');
END;
$setup$;

CREATE TEMP TABLE s1dev07t_ids AS
SELECT (SELECT module_id FROM public.module WHERE module_code = 'customer') AS customer,
       (SELECT right_id FROM public.right_catalog WHERE right_code = 'add_customer') AS add_customer;
GRANT SELECT ON s1dev07t_ids TO authenticated;

CREATE FUNCTION pg_temp.expect_rights_denied(p_target UUID, p_label TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_customer BIGINT := (SELECT customer FROM s1dev07t_ids);
    v_add_customer BIGINT := (SELECT add_customer FROM s1dev07t_ids);
BEGIN
    BEGIN
        PERFORM public.get_user_permissions(p_target);
        RAISE EXCEPTION '% read the rights of %', current_setting('request.jwt.claim.sub'), p_label;
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_user_permissions(p_target, ARRAY[v_add_customer]);
        RAISE EXCEPTION '% changed the rights of %', current_setting('request.jwt.claim.sub'), p_label;
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.get_user_module_access(p_target);
        RAISE EXCEPTION '% read the module access of %', current_setting('request.jwt.claim.sub'), p_label;
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_user_access(p_target, ARRAY[v_customer], ARRAY[v_add_customer]);
        RAISE EXCEPTION '% changed the module access of %', current_setting('request.jwt.claim.sub'), p_label;
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.expect_rights_denied(UUID, TEXT) TO authenticated;

CREATE TEMP TABLE s1dev07t_audit AS SELECT count(*)::BIGINT AS n FROM public.audit_log;
GRANT SELECT ON s1dev07t_audit TO authenticated;

-- Superadmin: a User is manageable; an Admin, another Admin and the Superadmin's own account are not.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0e07140-0000-4000-8000-00000000000d', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0e07140-0000-4000-8000-00000000000d","role":"authenticated","app_metadata":{"hope_first_password_complete":true}}', true);
DO $$
DECLARE
    c_user CONSTANT UUID := 'd0e07140-0000-4000-8000-00000000000c';
    v_customer BIGINT := (SELECT customer FROM s1dev07t_ids);
    v_add_customer BIGINT := (SELECT add_customer FROM s1dev07t_ids);
BEGIN
    IF (SELECT count(*) FROM public.get_user_permissions(c_user)) <> 36 THEN
        RAISE EXCEPTION 'Superadmin could not read a User''s rights (catalogue must stay 36)';
    END IF;
    IF (SELECT count(*) FROM public.get_user_module_access(c_user)) <> 5 THEN
        RAISE EXCEPTION 'Superadmin could not read a User''s module access';
    END IF;
    IF NOT public.set_user_access(c_user, ARRAY[v_customer], ARRAY[v_add_customer]) THEN
        RAISE EXCEPTION 'Superadmin could not save a User''s rights';
    END IF;
    PERFORM pg_temp.expect_rights_denied('d0e07140-0000-4000-8000-00000000000a', 'an Admin');
    PERFORM pg_temp.expect_rights_denied('d0e07140-0000-4000-8000-00000000000d', 'the Superadmin');
END;
$$;
RESET ROLE;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.audit_log) <= (SELECT n FROM s1dev07t_audit) THEN
        RAISE EXCEPTION 'the User rights save was not audited';
    END IF;
END;
$$;
UPDATE s1dev07t_audit SET n = (SELECT count(*) FROM public.audit_log);

-- Admin: a User is manageable; another Admin, itself and the Superadmin are not.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0e07140-0000-4000-8000-00000000000a', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0e07140-0000-4000-8000-00000000000a","role":"authenticated","app_metadata":{"hope_first_password_complete":true}}', true);
DO $$
BEGIN
    IF (SELECT count(*) FROM public.get_user_module_access('d0e07140-0000-4000-8000-00000000000c')) <> 5 THEN
        RAISE EXCEPTION 'Admin could not read a User''s module access';
    END IF;
    PERFORM pg_temp.expect_rights_denied('d0e07140-0000-4000-8000-00000000000b', 'another Admin');
    PERFORM pg_temp.expect_rights_denied('d0e07140-0000-4000-8000-00000000000a', 'their own Admin account');
    PERFORM pg_temp.expect_rights_denied('d0e07140-0000-4000-8000-00000000000d', 'the Superadmin');
END;
$$;
RESET ROLE;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.audit_log) <> (SELECT n FROM s1dev07t_audit) THEN
        RAISE EXCEPTION 'refused Rights requests wrote audit rows';
    END IF;
END;
$$;

ROLLBACK;
