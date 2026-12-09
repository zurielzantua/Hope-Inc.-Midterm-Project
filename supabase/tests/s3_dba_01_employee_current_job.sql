-- S3-DBA-01 regression test for the current Job and Department view.
-- Run against an isolated database after all migrations; all fixtures roll back.

\set ON_ERROR_STOP on
SELECT upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS fixture_suffix \gset
SELECT 'T' || :'fixture_suffix' AS current_empno \gset
SELECT 'U' || :'fixture_suffix' AS no_history_empno \gset
SELECT substr('D' || :'fixture_suffix', 1, 3) AS dept_code \gset
SELECT substr('A' || :'fixture_suffix', 1, 4) AS old_jobcode \gset
SELECT substr('B' || :'fixture_suffix', 1, 4) AS current_jobcode \gset
SELECT substr('C' || :'fixture_suffix', 1, 4) AS inactive_jobcode \gset
SELECT substr('E' || :'fixture_suffix', 1, 4) AS future_jobcode \gset

BEGIN;
SELECT set_config('hope.s3_dba_01.current_empno', :'current_empno', true);
SELECT set_config('hope.s3_dba_01.no_history_empno', :'no_history_empno', true);
SELECT set_config('hope.s3_dba_01.current_jobcode', :'current_jobcode', true);
SELECT set_config('hope.s3_dba_01.dept_code', :'dept_code', true);

INSERT INTO public.department (deptcode, deptname)
VALUES (:'dept_code', 'Test Department');

INSERT INTO public.job (jobcode, jobdesc)
VALUES
    (:'old_jobcode', 'Old role'),
    (:'current_jobcode', 'Current role'),
    (:'inactive_jobcode', 'Inactive role'),
    (:'future_jobcode', 'Future role');

INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate)
VALUES
    (:'current_empno', 'Test', 'History', 'F', DATE '1990-01-01', DATE '2020-01-01'),
    (:'no_history_empno', 'Test', 'No History', 'M', DATE '1991-01-01', DATE '2021-01-01');

INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode, is_deleted)
VALUES
    (:'current_empno', :'old_jobcode',
     (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date - 30, 100.00, :'dept_code', false),
    (:'current_empno', :'current_jobcode',
     (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date - 2, 120.00, :'dept_code', false),
    (:'current_empno', :'inactive_jobcode',
     (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date - 1, 130.00, :'dept_code', true),
    (:'current_empno', :'future_jobcode',
     (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date + 2, 140.00, :'dept_code', false);

DO $test$
DECLARE
    v_empno varchar(5) := current_setting('hope.s3_dba_01.current_empno');
    v_no_history_empno varchar(5) := current_setting('hope.s3_dba_01.no_history_empno');
    v_expected_jobcode varchar(4) := current_setting('hope.s3_dba_01.current_jobcode');
    v_expected_deptcode varchar(3) := current_setting('hope.s3_dba_01.dept_code');
    v_jobcode varchar(4);
    v_deptcode varchar(4);
    v_jobdesc varchar(20);
    v_deptname varchar(20);
    v_effdate date;
BEGIN
    SELECT jobcode, deptcode, jobdesc, deptname, effdate
      INTO v_jobcode, v_deptcode, v_jobdesc, v_deptname, v_effdate
      FROM public.employee_current_job
     WHERE empno = v_empno;

    IF v_jobcode IS DISTINCT FROM v_expected_jobcode
       OR v_deptcode IS DISTINCT FROM v_expected_deptcode
       OR v_jobdesc IS DISTINCT FROM 'Current role'
       OR v_deptname IS DISTINCT FROM 'Test Department'
       OR v_effdate IS DISTINCT FROM
          (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date - 2 THEN
        RAISE EXCEPTION 'current position did not select the latest eligible, non-deleted history row';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.employee_current_job
         WHERE empno = v_no_history_empno
           AND jobcode IS NULL AND deptcode IS NULL AND effdate IS NULL
    ) THEN
        RAISE EXCEPTION 'employee without history was omitted or assigned a current position';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'employee_current_job'
           AND column_name = 'salary'
    ) THEN
        RAISE EXCEPTION 'current-position view must not expose salary';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_class AS relation
        WHERE relation.oid = 'public.employee_current_job'::regclass
          AND relation.reloptions @> ARRAY['security_invoker=true']
    ) THEN
        RAISE EXCEPTION 'current-position view must preserve underlying RLS';
    END IF;

    IF NOT pg_catalog.has_table_privilege('service_role', 'public.employee_current_job', 'SELECT')
       OR pg_catalog.has_table_privilege('anon', 'public.employee_current_job', 'SELECT')
       OR pg_catalog.has_table_privilege('authenticated', 'public.employee_current_job', 'SELECT') THEN
        RAISE EXCEPTION 'current-position view privileges do not follow the trusted server access contract';
    END IF;
END;
$test$;

SET LOCAL ROLE service_role;
DO $test$
DECLARE
    v_empno varchar(5) := current_setting('hope.s3_dba_01.current_empno');
    v_jobcode varchar(4);
BEGIN
    SELECT jobcode INTO v_jobcode
      FROM public.employee_current_job
     WHERE empno = v_empno;

    IF v_jobcode IS DISTINCT FROM current_setting('hope.s3_dba_01.current_jobcode') THEN
        RAISE EXCEPTION 'trusted server role could not read the derived current position';
    END IF;
END;
$test$;
RESET ROLE;

ROLLBACK;
