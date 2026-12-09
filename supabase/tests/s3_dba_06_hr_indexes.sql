-- S3-DBA-06 regression check. Run after the HR index migration.
\set ON_ERROR_STOP on

DO $test$
DECLARE
    v_dept_definition text;
    v_job_definition text;
    v_employee_history_definition text;
BEGIN
    IF to_regclass('public.jobhistory_active_deptcode_idx') IS NULL
       OR to_regclass('public.jobhistory_active_jobcode_idx') IS NULL
       OR to_regclass('public.jobhistory_active_empno_effdate_idx') IS NULL THEN
        RAISE EXCEPTION 'active-child or current-position lookup indexes are missing';
    END IF;

    SELECT pg_get_indexdef('public.jobhistory_active_deptcode_idx'::regclass)
      INTO v_dept_definition;
    SELECT pg_get_indexdef('public.jobhistory_active_jobcode_idx'::regclass)
      INTO v_job_definition;
    SELECT pg_get_indexdef('public.jobhistory_active_empno_effdate_idx'::regclass)
      INTO v_employee_history_definition;

    IF position('(deptcode)' in v_dept_definition) = 0
       OR position('WHERE' in v_dept_definition) = 0
       OR position('is_deleted' in v_dept_definition) = 0 THEN
        RAISE EXCEPTION 'Department active-child index does not match its lookup predicate: %', v_dept_definition;
    END IF;
    IF position('(jobcode)' in v_job_definition) = 0
       OR position('WHERE' in v_job_definition) = 0
       OR position('is_deleted' in v_job_definition) = 0 THEN
        RAISE EXCEPTION 'Job active-child index does not match its lookup predicate: %', v_job_definition;
    END IF;
    IF position('(empno, effdate DESC)' in v_employee_history_definition) = 0
       OR position('WHERE' in v_employee_history_definition) = 0
       OR position('is_deleted' in v_employee_history_definition) = 0 THEN
        RAISE EXCEPTION 'Current-position index does not match its lookup predicate: %', v_employee_history_definition;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conrelid = 'public.jobhistory'::regclass
           AND conname = 'jobhistory_empno_effdate_key'
           AND contype = 'u'
    ) THEN
        RAISE EXCEPTION 'existing employee/effective-date uniqueness contract is missing';
    END IF;
END;
$test$;
