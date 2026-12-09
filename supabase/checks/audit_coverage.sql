-- S4-DBA-09: read-only audit trigger coverage check.
-- Run with psql as a database owner after the Sprint 4 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/audit_coverage.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- Every business table keeps its audit, Stamp and no-hard-delete triggers.
    SELECT count(*) INTO findings FROM (SELECT t.name, k.suffix FROM unnest(ARRAY['customer','product','pricehist','employee','job','department','jobhistory','sales','salesdetail','payment','app_user','user_permission','user_module_access']) AS t(name) CROSS JOIN unnest(ARRAY['_aiu_audit','_biu_stamp','_bd_block','_bt_block']) AS k(suffix) WHERE NOT EXISTS (SELECT 1 FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid WHERE c.relnamespace = 'public'::regnamespace AND c.relname = t.name AND g.tgname = t.name || k.suffix AND g.tgenabled <> 'D')) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% required audit, Stamp or delete-block triggers are missing or disabled', findings;
    END IF;

    -- The audit log itself cannot be edited or truncated.
    SELECT count(*) INTO findings FROM (SELECT name FROM unnest(ARRAY['audit_log_protect_row','audit_log_protect_truncate']) AS name WHERE NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = 'public.audit_log'::regclass AND g.tgname = name AND g.tgenabled <> 'D')) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% audit log protection triggers are missing or disabled', findings;
    END IF;

    -- Every audit entry names an actor and a known action.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.audit_log WHERE nullif(trim(action_by), '') IS NULL OR action NOT IN ('ADD','EDIT','DELETE','RESTORE')) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% audit log entries have no actor or an unknown action', findings;
    END IF;

END;
$check$;

ROLLBACK;
