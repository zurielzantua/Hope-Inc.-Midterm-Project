-- S1-DEV-07 module access RPC test (Student Guide §3.8).
-- Run against a Supabase database after all migrations (needs S1-DBA-03
-- user_module_access):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s1_dev_07_module_access_rpcs.sql
--
-- Checks:
--   * grants: authenticated only; anon/service_role cannot execute
--   * an Admin can switch a module on with no action rights (view only)
--   * rights outside the ticked modules are rejected; unticking a module
--     removes its rights; saves are attributed to the Admin
--   * an Admin cannot read/change another Admin; a User cannot use the RPCs
--   * the right catalogue stays at 36
-- Everything rolls back.

\set ON_ERROR_STOP on
BEGIN;

DO $setup$
DECLARE
    v_user BIGINT := (SELECT role_id FROM public.role WHERE role_code = 'user' AND NOT is_deleted);
    v_admin BIGINT := (SELECT role_id FROM public.role WHERE role_code = 'admin' AND NOT is_deleted);
BEGIN
    INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
        ('d0e07000-0000-4000-8000-00000000000a', 's1dev07-admin@example.test', '{"hope_first_password_complete": true}'),
        ('d0e07000-0000-4000-8000-00000000000b', 's1dev07-admin2@example.test', '{"hope_first_password_complete": true}'),
        ('d0e07000-0000-4000-8000-00000000000c', 's1dev07-user@example.test', '{"hope_first_password_complete": true}');
    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state) VALUES
        ('d0e07000-0000-4000-8000-00000000000a', 'Ada', 'Admin', 's1dev07-admin@example.test', v_admin, 'approved'),
        ('d0e07000-0000-4000-8000-00000000000b', 'Abe', 'Admin', 's1dev07-admin2@example.test', v_admin, 'approved'),
        ('d0e07000-0000-4000-8000-00000000000c', 'Uma', 'User', 's1dev07-user@example.test', v_user, 'approved');

    IF has_function_privilege('anon', 'public.get_user_module_access(uuid)', 'EXECUTE')
       OR has_function_privilege('service_role', 'public.get_user_module_access(uuid)', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.get_user_module_access(uuid)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.set_user_access(uuid,bigint[],bigint[])', 'EXECUTE')
       OR has_function_privilege('service_role', 'public.set_user_access(uuid,bigint[],bigint[])', 'EXECUTE')
       OR NOT has_function_privilege('authenticated', 'public.set_user_access(uuid,bigint[],bigint[])', 'EXECUTE') THEN
        RAISE EXCEPTION 'module access RPC grants are incorrect';
    END IF;
END;
$setup$;

-- Catalogue ids are resolved before switching role, because catalogue RLS
-- also requires a completed first-password session.
CREATE TEMP TABLE s1dev07_ids AS
SELECT (SELECT module_id FROM public.module WHERE module_code = 'customer') AS customer,
       (SELECT module_id FROM public.module WHERE module_code = 'product') AS product,
       (SELECT right_id FROM public.right_catalog WHERE right_code = 'add_customer') AS add_customer,
       (SELECT right_id FROM public.right_catalog WHERE right_code = 'add_product') AS add_product;
GRANT SELECT ON s1dev07_ids TO authenticated;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0e07000-0000-4000-8000-00000000000a', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0e07000-0000-4000-8000-00000000000a","role":"authenticated","app_metadata":{"hope_first_password_complete":true}}', true);
DO $$
DECLARE
    c_user CONSTANT UUID := 'd0e07000-0000-4000-8000-00000000000c';
    v_customer BIGINT := (SELECT customer FROM s1dev07_ids);
    v_product BIGINT := (SELECT product FROM s1dev07_ids);
    v_add_customer BIGINT := (SELECT add_customer FROM s1dev07_ids);
    v_add_product BIGINT := (SELECT add_product FROM s1dev07_ids);
BEGIN
    IF v_customer IS NULL OR v_product IS NULL OR v_add_customer IS NULL OR v_add_product IS NULL THEN
        RAISE EXCEPTION 'catalogue fixture ids are missing';
    END IF;
    IF (SELECT count(*) FROM public.get_user_module_access(c_user)) <> 5
       OR EXISTS (SELECT 1 FROM public.get_user_module_access(c_user) WHERE is_enabled) THEN
        RAISE EXCEPTION 'new user should list 5 modules, all off';
    END IF;
    IF (SELECT count(*) FROM public.get_user_permissions(c_user)) <> 36 THEN
        RAISE EXCEPTION 'right catalogue must stay at 36';
    END IF;

    -- Product on with no rights; Customer on with Add Customer.
    PERFORM public.set_user_access(c_user, ARRAY[v_customer, v_product], ARRAY[v_add_customer]);
    IF (SELECT array_agg(module_code ORDER BY module_id) FROM public.get_user_module_access(c_user) WHERE is_enabled)
       IS DISTINCT FROM ARRAY['customer', 'product'] THEN
        RAISE EXCEPTION 'module access did not persist';
    END IF;
    IF (SELECT array_agg(right_code) FROM public.get_user_permissions(c_user) WHERE is_assigned)
       IS DISTINCT FROM ARRAY['add_customer'] THEN
        RAISE EXCEPTION 'rights did not persist';
    END IF;

    -- A right outside the ticked modules is rejected and nothing changes.
    BEGIN
        PERFORM public.set_user_access(c_user, ARRAY[v_customer], ARRAY[v_add_customer, v_add_product]);
        RAISE EXCEPTION 'right outside a ticked module was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'invalid_right_ids' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_user_access(c_user, ARRAY[999]::BIGINT[], ARRAY[]::BIGINT[]);
        RAISE EXCEPTION 'unknown module was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'invalid_module_ids' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_user_access(c_user, ARRAY[v_customer, v_customer], ARRAY[]::BIGINT[]);
        RAISE EXCEPTION 'duplicate module was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN
        IF SQLERRM <> 'invalid_module_ids' THEN RAISE; END IF;
    END;

    -- Untick Customer: its rights go too; Product stays on (view only).
    PERFORM public.set_user_access(c_user, ARRAY[v_product], ARRAY[]::BIGINT[]);
    IF (SELECT array_agg(module_code) FROM public.get_user_module_access(c_user) WHERE is_enabled)
       IS DISTINCT FROM ARRAY['product'] THEN
        RAISE EXCEPTION 'unticking Customer did not switch it off';
    END IF;
    IF EXISTS (SELECT 1 FROM public.get_user_permissions(c_user) WHERE is_assigned) THEN
        RAISE EXCEPTION 'unticked module kept its rights';
    END IF;

    -- Another Admin is off limits.
    BEGIN
        PERFORM public.get_user_module_access('d0e07000-0000-4000-8000-00000000000b');
        RAISE EXCEPTION 'Admin read another Admin module access';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.set_user_access('d0e07000-0000-4000-8000-00000000000b', ARRAY[v_product], ARRAY[]::BIGINT[]);
        RAISE EXCEPTION 'Admin changed another Admin module access';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
END;
$$;
RESET ROLE;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.audit_log
                    WHERE table_name = 'user_module_access'
                      AND action_by = 's1dev07-admin@example.test') THEN
        RAISE EXCEPTION 'module access changes were not attributed to the Admin';
    END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0e07000-0000-4000-8000-00000000000c', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0e07000-0000-4000-8000-00000000000c","role":"authenticated","app_metadata":{"hope_first_password_complete":true}}', true);
DO $$
BEGIN
    BEGIN
        PERFORM public.set_user_access('d0e07000-0000-4000-8000-00000000000c', ARRAY[1]::BIGINT[], ARRAY[]::BIGINT[]);
        RAISE EXCEPTION 'a User changed their own module access';
    EXCEPTION WHEN insufficient_privilege THEN
        IF SQLERRM <> 'rights_access_denied' THEN RAISE; END IF;
    END;
END;
$$;
RESET ROLE;

ROLLBACK;
