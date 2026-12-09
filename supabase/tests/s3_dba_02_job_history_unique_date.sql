-- S3-DBA-02 regression test. Run in a disposable database after all migrations.
-- The fixtures and audit rows roll back.

\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
    v_constraint text;
    v_empno varchar(5) := '00001';
    v_effdate date := DATE '2500-01-01';
BEGIN
    INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
    VALUES (v_empno, 'HRS', v_effdate, 50000, 'HRD');

    BEGIN
        INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
        VALUES (v_empno, 'MGR', v_effdate, 60000, 'HRD');
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    END;
    IF v_constraint IS DISTINCT FROM 'jobhistory_empno_effdate_key' THEN
        RAISE EXCEPTION 'different jobs on the same employee/effective date were not rejected by the intended constraint';
    END IF;

    UPDATE public.jobhistory
       SET is_deleted = TRUE
     WHERE empno = v_empno AND jobcode = 'HRS' AND effdate = v_effdate;

    v_constraint := NULL;
    BEGIN
        INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
        VALUES (v_empno, 'MGR', v_effdate, 60000, 'HRD');
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    END;
    IF v_constraint IS DISTINCT FROM 'jobhistory_empno_effdate_key' THEN
        RAISE EXCEPTION 'a soft-deleted history row did not reserve its employee/effective date';
    END IF;

    INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
    VALUES (v_empno, 'MGR', v_effdate + 1, 60000, 'HRD');

    INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
    VALUES ('00003', 'MGR', v_effdate, 60000, 'HRD');
END;
$test$;

ROLLBACK;
