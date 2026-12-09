-- S3-DBA-07: read-only Human Resources integrity check.
-- Run with psql as a database owner after the Sprint 3 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/hr_integrity.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- 1. Separation can never precede hiring.
    SELECT count(*) INTO findings
      FROM public.employee
     WHERE sepdate IS NOT NULL AND hiredate IS NOT NULL AND sepdate < hiredate;
    IF findings > 0 THEN
        RAISE EXCEPTION '% employees have a separation date before the hire date', findings;
    END IF;

    -- 2. Active job history must point at an existing employee, job and department,
    --    and an active employee's history must not point at a deleted job or department.
    SELECT count(*) INTO findings
      FROM public.jobhistory AS h
      LEFT JOIN public.employee AS e ON e.empno = h.empno
      LEFT JOIN public.job AS j ON j.jobcode = h.jobcode
      LEFT JOIN public.department AS d ON d.deptcode = h.deptcode
     WHERE NOT h.is_deleted
       AND (e.empno IS NULL OR j.jobcode IS NULL OR d.deptcode IS NULL
            OR (NOT e.is_deleted AND (j.is_deleted OR d.is_deleted)));
    IF findings > 0 THEN
        RAISE EXCEPTION '% active job history rows reference a missing or deleted parent', findings;
    END IF;

    -- 3. Salaries on active history rows are present and not negative.
    SELECT count(*) INTO findings
      FROM public.jobhistory
     WHERE NOT is_deleted AND (salary IS NULL OR salary < 0);
    IF findings > 0 THEN
        RAISE EXCEPTION '% active job history rows have a missing or negative salary', findings;
    END IF;

    -- 4. The current-job view must show each employee's latest active assignment
    --    on or before today (Manila time), as the HR screens and reports expect.
    WITH latest AS (
        SELECT DISTINCT ON (h.empno) h.empno, h.jobcode, h.deptcode, h.effdate
          FROM public.jobhistory AS h
         WHERE NOT h.is_deleted
           AND h.effdate <= (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date
         ORDER BY h.empno, h.effdate DESC
    )
    SELECT count(*) INTO findings
      FROM public.employee AS e
      JOIN public.employee_current_job AS v ON v.empno = e.empno
      LEFT JOIN latest AS l ON l.empno = e.empno
     WHERE v.jobcode IS DISTINCT FROM l.jobcode
        OR v.deptcode IS DISTINCT FROM l.deptcode
        OR v.effdate IS DISTINCT FROM l.effdate;
    IF findings > 0 THEN
        RAISE EXCEPTION '% employees show a current job that differs from their latest history', findings;
    END IF;
END;
$check$;

ROLLBACK;
