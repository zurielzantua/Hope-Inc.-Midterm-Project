-- S4-DBA-04 regression test. Run after the S1 audit migration in a disposable database.
\set ON_ERROR_STOP on

BEGIN;
DO $test$
DECLARE
    v_visible_rows bigint;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
         WHERE oid = 'public.audit_log_superadmin'::regclass
           AND reloptions @> ARRAY['security_invoker=true']
    ) THEN
        RAISE EXCEPTION 'Audit summary view must use invoker security';
    END IF;
    IF NOT has_table_privilege('service_role', 'public.audit_log_superadmin', 'SELECT')
       OR has_table_privilege('anon', 'public.audit_log_superadmin', 'SELECT')
       OR has_table_privilege('authenticated', 'public.audit_log_superadmin', 'SELECT')
       OR has_table_privilege('anon', 'public.audit_log', 'SELECT')
       OR has_table_privilege('authenticated', 'public.audit_log', 'SELECT')
       OR NOT has_table_privilege('service_role', 'public.audit_log', 'SELECT')
       OR has_table_privilege('service_role', 'public.audit_log_superadmin', 'UPDATE') THEN
        RAISE EXCEPTION 'Audit summary privileges are broader or narrower than the contract';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'audit_log_superadmin'
           AND column_name IN ('old_values', 'new_values')
    ) OR (
        SELECT count(*) FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'audit_log_superadmin'
    ) <> 6 THEN
        RAISE EXCEPTION 'Audit summary view exposes unexpected columns';
    END IF;
END;
$test$;

SET LOCAL ROLE anon;
DO $test$
DECLARE v_count bigint;
BEGIN
    BEGIN
        SELECT count(*) INTO v_count FROM public.audit_log;
        RAISE EXCEPTION 'anon unexpectedly selected audit_log';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        SELECT count(*) INTO v_count FROM public.audit_log_superadmin;
        RAISE EXCEPTION 'anon unexpectedly selected the audit summary view';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$test$;
RESET ROLE;

SET LOCAL ROLE authenticated;
DO $test$
DECLARE v_count bigint;
BEGIN
    BEGIN
        SELECT count(*) INTO v_count FROM public.audit_log;
        RAISE EXCEPTION 'authenticated unexpectedly selected audit_log';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        SELECT count(*) INTO v_count FROM public.audit_log_superadmin;
        RAISE EXCEPTION 'authenticated unexpectedly selected the audit summary view';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$test$;
RESET ROLE;

SET LOCAL ROLE service_role;
DO $test$
DECLARE
    v_count bigint;
    v_newest bigint;
BEGIN
    SELECT count(*) INTO v_count FROM public.audit_log_superadmin;
    SELECT max(audit_id) INTO v_newest FROM public.audit_log_superadmin;
    IF v_count < 0 OR (v_count > 0 AND v_newest IS NULL) THEN
        RAISE EXCEPTION 'service_role could not read the limited audit summary';
    END IF;
END;
$test$;
ROLLBACK;
