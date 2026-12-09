-- S3-DBA-06 HR index review. Run only on a disposable clone after S3-DBA-01–04.
-- The script inserts 5,000 fabricated Employees and 25,000 fabricated JobHistory
-- rows, compares current-position and active-parent lookup plans, then rolls back.
-- ANALYZE statistics may persist across rollback, so discard the disposable DB.
-- Refuses to reuse the X employee / Z job and department prefixes.
--
-- Example:
--   psql "$HOPE_ISOLATED_DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f supabase/benchmarks/s3_dba_06_hr_query_plans.sql

\set ON_ERROR_STOP on
BEGIN;

DO $preflight$
BEGIN
    IF EXISTS (SELECT 1 FROM public.employee WHERE empno LIKE 'X%')
       OR EXISTS (SELECT 1 FROM public.department WHERE deptcode LIKE 'Z%')
       OR EXISTS (SELECT 1 FROM public.job WHERE jobcode LIKE 'Z%') THEN
        RAISE EXCEPTION 'benchmark fixture prefix already exists; use a fresh disposable database';
    END IF;
END;
$preflight$;

INSERT INTO public.department (deptcode, deptname, is_deleted)
SELECT 'Z' || lpad(number::text, 2, '0'), 'HR Perf ' || number, false
  FROM generate_series(0, 99) AS number;

INSERT INTO public.job (jobcode, jobdesc, is_deleted)
SELECT 'Z' || lpad(number::text, 3, '0'), 'HR Perf Job ' || number, false
  FROM generate_series(0, 99) AS number;

INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate, sepdate, is_deleted)
SELECT 'X' || lpad(number::text, 4, '0'), 'Perf', 'Demo', 'M',
       DATE '1990-01-01', DATE '2010-01-01', NULL, false
  FROM generate_series(1, 5000) AS number;

INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode, is_deleted)
SELECT 'X' || lpad(employee_number::text, 4, '0'),
       'Z' || lpad(((employee_number + history_number) % 100)::text, 3, '0'),
       DATE '2010-01-01' + ((history_number - 1) * 365),
       (1000 + history_number * 100)::numeric,
       'Z' || lpad(((employee_number + history_number) % 100)::text, 2, '0'),
       history_number < 5
  FROM generate_series(1, 5000) AS employee_number
 CROSS JOIN generate_series(1, 5) AS history_number;

ANALYZE public.employee;
ANALYZE public.jobhistory;
ANALYZE public.department;
ANALYZE public.job;

-- The existing unique empno/effective-date index supports this lookup.
\echo 'Current-position lookup for one Employee'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT empno, jobcode, deptcode, effdate
  FROM public.employee_current_job
 WHERE empno = 'X5000';

\echo 'Current-position lookup for all Employees'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT empno, jobcode, deptcode, effdate
  FROM public.employee_current_job;

-- These predicates match trg_check_children() parent-deactivation checks.
DROP INDEX IF EXISTS public.jobhistory_active_deptcode_idx;
DROP INDEX IF EXISTS public.jobhistory_active_jobcode_idx;
DROP INDEX IF EXISTS public.jobhistory_active_empno_effdate_idx;

\echo 'Parent child-count without candidate partial indexes: Department'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT count(*) FROM public.jobhistory
 WHERE deptcode = 'Z01' AND NOT is_deleted;

\echo 'Parent child-count without candidate partial indexes: Job'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT count(*) FROM public.jobhistory
 WHERE jobcode = 'Z001' AND NOT is_deleted;

CREATE INDEX jobhistory_active_deptcode_idx
    ON public.jobhistory (deptcode)
    WHERE NOT is_deleted;
CREATE INDEX jobhistory_active_jobcode_idx
    ON public.jobhistory (jobcode)
    WHERE NOT is_deleted;
CREATE INDEX jobhistory_active_empno_effdate_idx
    ON public.jobhistory (empno, effdate DESC)
    WHERE NOT is_deleted;
ANALYZE public.jobhistory;

\echo 'Parent child-count with candidate partial index: Department'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT count(*) FROM public.jobhistory
 WHERE deptcode = 'Z01' AND NOT is_deleted;

\echo 'Parent child-count with candidate partial index: Job'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT count(*) FROM public.jobhistory
 WHERE jobcode = 'Z001' AND NOT is_deleted;

\echo 'Current-position lookup for one Employee after the active-history index'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT empno, jobcode, deptcode, effdate
  FROM public.employee_current_job
 WHERE empno = 'X5000';

\echo 'Full current-position view after the active-history index'
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT empno, jobcode, deptcode, effdate
  FROM public.employee_current_job;

ROLLBACK;
