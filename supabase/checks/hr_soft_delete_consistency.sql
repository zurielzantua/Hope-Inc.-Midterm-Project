-- S3-DBA-09: read-only HR soft-delete consistency check.
-- Run with psql as a database owner after the Sprint 3 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/hr_soft_delete_consistency.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- A deleted employee keeps no active job history (S3-DBA-04 parent rule).
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.employee e JOIN public.jobhistory h ON h.empno = e.empno WHERE e.is_deleted AND NOT h.is_deleted) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% deleted employees still have active job history', findings;
    END IF;

    -- A deleted job or department is not used by active job history of an active employee.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.jobhistory h JOIN public.employee e ON e.empno = h.empno LEFT JOIN public.job j ON j.jobcode = h.jobcode LEFT JOIN public.department d ON d.deptcode = h.deptcode WHERE NOT h.is_deleted AND NOT e.is_deleted AND (j.is_deleted OR d.is_deleted)) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% active job history points at a deleted job or department', findings;
    END IF;

    -- HR Stamps use the guide format, and active rows never show DELETED.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM (SELECT is_deleted, stamp FROM public.employee UNION ALL SELECT is_deleted, stamp FROM public.job UNION ALL SELECT is_deleted, stamp FROM public.department UNION ALL SELECT is_deleted, stamp FROM public.jobhistory) AS s WHERE stamp IS NULL OR stamp !~ '^(CREATED|EDITED|DELETED|RESTORED) \S+ [0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{1,2}:[0-9]{2} (AM|PM)$' OR (NOT is_deleted AND stamp LIKE 'DELETED %')) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% HR rows have a missing, malformed or contradicting Stamp', findings;
    END IF;

END;
$check$;

ROLLBACK;
