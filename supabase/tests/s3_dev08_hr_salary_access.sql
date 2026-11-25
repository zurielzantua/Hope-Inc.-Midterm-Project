-- S3-DEV-08 negative database access checks. Run after all migrations in a disposable Supabase-compatible database.
\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
    v_rls_enabled boolean;
    v_seeded_history bigint;
BEGIN
    SELECT c.relrowsecurity INTO v_rls_enabled
      FROM pg_class AS c
      JOIN pg_namespace AS n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'jobhistory';
    IF v_rls_enabled IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'RLS is not enabled on public.jobhistory';
    END IF;

    SELECT count(*) INTO v_seeded_history FROM public.jobhistory;
    IF v_seeded_history = 0 THEN
        RAISE EXCEPTION 'The negative-access test needs existing Job History rows to avoid a vacuous pass';
    END IF;

    IF EXISTS (
        SELECT 1
          FROM pg_policies AS p
          CROSS JOIN LATERAL unnest(p.roles) AS r(role_name)
         WHERE p.schemaname = 'public'
           AND p.tablename IN ('jobhistory', 'jobhistory_active')
           AND r.role_name::text IN ('public', 'authenticated', 'anon')
    ) THEN
        RAISE EXCEPTION 'Client roles have a direct Job History policy';
    END IF;

    IF has_table_privilege('authenticated', 'public.employee_current_job', 'SELECT') THEN
        RAISE EXCEPTION 'authenticated can directly select the employee current-position view';
    END IF;
    IF has_table_privilege('anon', 'public.employee_current_job', 'SELECT') THEN
        RAISE EXCEPTION 'anon can directly select the employee current-position view';
    END IF;
END;
$test$;

SET LOCAL ROLE authenticated;
DO $test$
DECLARE
    v_rows bigint;
BEGIN
    BEGIN
        SELECT count(salary) INTO v_rows FROM public.jobhistory;
        IF v_rows <> 0 THEN RAISE EXCEPTION 'authenticated read Job History rows'; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    BEGIN
        SELECT count(salary) INTO v_rows FROM public.jobhistory_active;
        IF v_rows <> 0 THEN RAISE EXCEPTION 'authenticated read active Job History rows'; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    BEGIN
        SELECT count(*) INTO v_rows FROM public.employee_current_job;
        IF v_rows <> 0 THEN RAISE EXCEPTION 'authenticated read employee current-position rows'; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
END;
$test$;

SET LOCAL ROLE anon;
DO $test$
DECLARE
    v_rows bigint;
BEGIN
    BEGIN
        SELECT count(salary) INTO v_rows FROM public.jobhistory;
        IF v_rows <> 0 THEN RAISE EXCEPTION 'anon read Job History rows'; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    BEGIN
        SELECT count(salary) INTO v_rows FROM public.jobhistory_active;
        IF v_rows <> 0 THEN RAISE EXCEPTION 'anon read active Job History rows'; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    BEGIN
        SELECT count(*) INTO v_rows FROM public.employee_current_job;
        IF v_rows <> 0 THEN RAISE EXCEPTION 'anon read employee current-position rows'; END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
END;
$test$;

RESET ROLE;
ROLLBACK;
