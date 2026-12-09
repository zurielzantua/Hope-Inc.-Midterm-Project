-- S1-DBA-03 module access regression test (Student Guide §3.8).
-- Run against a Supabase database after all migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s1_dba_03_user_module_access.sql
--
-- Checks:
--   * the right catalogue still has exactly 36 rights
--   * backfill: every active right's module is switched on for that user
--   * an active right switches its module on; a module can be on with no rights
--   * switching a module off revokes only that module's rights
--   * hard delete is blocked; changes are stamped and audited
--   * RLS: a signed-in user reads only their own active rows; anon reads nothing
-- Everything rolls back.

\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE
    v_missing BIGINT;
BEGIN
    IF (SELECT count(*) FROM public.right_catalog WHERE NOT is_deleted) <> 36 THEN
        RAISE EXCEPTION 'right catalogue must stay at 36 rights';
    END IF;

    SELECT count(*) INTO v_missing
      FROM public.user_permission AS up
      JOIN public.right_catalog AS r ON r.right_id = up.right_id
     WHERE NOT up.is_deleted
       AND NOT EXISTS (
           SELECT 1 FROM public.user_module_access AS uma
            WHERE uma.auth_user_id = up.auth_user_id
              AND uma.module_id = r.module_id
              AND NOT uma.is_deleted);
    IF v_missing > 0 THEN
        RAISE EXCEPTION '% active right(s) have no module access', v_missing;
    END IF;
END;
$$;

DO $setup$
DECLARE
    v_role_id BIGINT;
BEGIN
    SELECT role_id INTO v_role_id FROM public.role WHERE role_code = 'user' AND NOT is_deleted;
    INSERT INTO auth.users (id, email) VALUES
        ('d0a03000-0000-4000-8000-000000000001', 's1dba03-alice@example.test'),
        ('d0a03000-0000-4000-8000-000000000002', 's1dba03-bob@example.test');
    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state)
    VALUES
        ('d0a03000-0000-4000-8000-000000000001', 'Alice', 'Access', 's1dba03-alice@example.test', v_role_id, 'approved'),
        ('d0a03000-0000-4000-8000-000000000002', 'Bob', 'Access', 's1dba03-bob@example.test', v_role_id, 'approved');
END;
$setup$;

DO $$
DECLARE
    c_alice CONSTANT UUID := 'd0a03000-0000-4000-8000-000000000001';
    v_customer BIGINT := (SELECT module_id FROM public.module WHERE module_code = 'customer');
    v_product BIGINT := (SELECT module_id FROM public.module WHERE module_code = 'product');
    v_add_customer BIGINT := (SELECT right_id FROM public.right_catalog WHERE right_code = 'add_customer');
    v_edit_customer BIGINT := (SELECT right_id FROM public.right_catalog WHERE right_code = 'edit_customer');
    v_add_product BIGINT := (SELECT right_id FROM public.right_catalog WHERE right_code = 'add_product');
    v_audit_before BIGINT;
    v_stamp TEXT;
BEGIN
    -- Module on, no action rights (read-only access).
    INSERT INTO public.user_module_access (auth_user_id, module_id) VALUES (c_alice, v_product);
    SELECT stamp INTO v_stamp FROM public.user_module_access WHERE auth_user_id = c_alice AND module_id = v_product;
    IF v_stamp IS NULL THEN RAISE EXCEPTION 'module access row was not stamped'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.audit_log WHERE table_name = 'user_module_access'
                    AND record_key = c_alice::text || '|' || v_product::text AND action = 'ADD') THEN
        RAISE EXCEPTION 'module access insert was not audited';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_permission up JOIN public.right_catalog r USING (right_id)
                WHERE up.auth_user_id = c_alice AND r.module_id = v_product AND NOT up.is_deleted) THEN
        RAISE EXCEPTION 'module access must not grant action rights';
    END IF;

    -- A right switches its module on.
    INSERT INTO public.user_permission (auth_user_id, right_id) VALUES (c_alice, v_add_customer), (c_alice, v_edit_customer);
    IF NOT EXISTS (SELECT 1 FROM public.user_module_access WHERE auth_user_id = c_alice
                    AND module_id = v_customer AND NOT is_deleted) THEN
        RAISE EXCEPTION 'granting a right did not switch its module on';
    END IF;
    INSERT INTO public.user_permission (auth_user_id, right_id) VALUES (c_alice, v_add_product);

    -- Switching Customer off revokes only Customer rights.
    UPDATE public.user_module_access SET is_deleted = TRUE WHERE auth_user_id = c_alice AND module_id = v_customer;
    IF EXISTS (SELECT 1 FROM public.user_permission WHERE auth_user_id = c_alice
                AND right_id IN (v_add_customer, v_edit_customer) AND NOT is_deleted) THEN
        RAISE EXCEPTION 'switching a module off left its rights active';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.user_permission WHERE auth_user_id = c_alice
                    AND right_id = v_add_product AND NOT is_deleted) THEN
        RAISE EXCEPTION 'switching Customer off revoked a Product right';
    END IF;

    -- Restoring a right restores its module.
    UPDATE public.user_permission SET is_deleted = FALSE WHERE auth_user_id = c_alice AND right_id = v_add_customer;
    IF NOT EXISTS (SELECT 1 FROM public.user_module_access WHERE auth_user_id = c_alice
                    AND module_id = v_customer AND NOT is_deleted) THEN
        RAISE EXCEPTION 'restoring a right did not switch its module back on';
    END IF;

    -- Hard delete is blocked.
    BEGIN
        DELETE FROM public.user_module_access WHERE auth_user_id = c_alice;
        RAISE EXCEPTION 'hard delete was allowed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Hard delete/truncate not allowed%' THEN RAISE; END IF;
    END;
END;
$$;

INSERT INTO public.user_module_access (auth_user_id, module_id)
SELECT 'd0a03000-0000-4000-8000-000000000002', module_id FROM public.module WHERE module_code = 'sales';

-- RLS: own active rows only.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'd0a03000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"d0a03000-0000-4000-8000-000000000001","role":"authenticated"}', true);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_module_access WHERE auth_user_id <> 'd0a03000-0000-4000-8000-000000000001') THEN
        RAISE EXCEPTION 'authenticated user can read other users module access';
    END IF;
    IF (SELECT count(*) FROM public.user_module_access) <> 2 THEN
        RAISE EXCEPTION 'authenticated user should see their 2 active modules, saw %', (SELECT count(*) FROM public.user_module_access);
    END IF;
    BEGIN
        INSERT INTO public.user_module_access (auth_user_id, module_id)
        VALUES ('d0a03000-0000-4000-8000-000000000001', 4);
        RAISE EXCEPTION 'authenticated user could write module access';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
    PERFORM 1 FROM public.user_module_access;
    RAISE EXCEPTION 'anon could read module access';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END;
$$;
RESET ROLE;

ROLLBACK;
