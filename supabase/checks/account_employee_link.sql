-- S3-DBA-08: read-only account-to-employee link check.
-- Run with psql as a database owner after the Sprint 3 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/account_employee_link.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- A linked account points at an existing employee (S3-DBA-03).
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.app_user u LEFT JOIN public.employee e ON e.empno = u.empno WHERE u.empno IS NOT NULL AND e.empno IS NULL) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% accounts are linked to an employee that does not exist', findings;
    END IF;

    -- An employee is linked to at most one active account.
    SELECT count(*) INTO findings FROM (SELECT empno FROM public.app_user WHERE empno IS NOT NULL AND NOT is_deleted GROUP BY empno HAVING count(*) > 1) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% employees are linked to more than one active account', findings;
    END IF;

    -- An approved, unblocked account is not linked to a deleted employee.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.app_user u JOIN public.employee e ON e.empno = u.empno WHERE NOT u.is_deleted AND NOT u.is_blocked AND u.account_state = 'approved' AND e.is_deleted) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% usable accounts are linked to a deleted employee', findings;
    END IF;

END;
$check$;

ROLLBACK;
