-- S3-DBA-04 HR parent/child regression test. Run after all migrations on a
-- disposable database; fixtures and audit records are rolled back.

\set ON_ERROR_STOP on
SELECT 'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS empno \gset
SELECT 'D' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 2)) AS deptcode \gset
SELECT 'J' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 3)) AS jobcode \gset
SELECT 'X' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS transno \gset
SELECT custno FROM public.customer_active ORDER BY custno LIMIT 1 \gset

BEGIN;
SELECT set_config('hope.s3_dba_04.empno', :'empno', true);
SELECT set_config('hope.s3_dba_04.deptcode', :'deptcode', true);
SELECT set_config('hope.s3_dba_04.jobcode', :'jobcode', true);
SELECT set_config('hope.s3_dba_04.transno', :'transno', true);
SELECT set_config('hope.s3_dba_04.custno', :'custno', true);

INSERT INTO public.department (deptcode, deptname) VALUES (:'deptcode', 'DBA04 department');
INSERT INTO public.job (jobcode, jobdesc) VALUES (:'jobcode', 'DBA04 job');
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate)
VALUES (:'empno', 'Test', 'HR Parent', 'F', DATE '1990-01-01', DATE '2020-01-01');
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
VALUES (:'empno', :'jobcode', DATE '2090-01-01', 50000, :'deptcode');

DO $test$
DECLARE
    v_empno varchar(5) := current_setting('hope.s3_dba_04.empno');
    v_deptcode varchar(3) := current_setting('hope.s3_dba_04.deptcode');
    v_jobcode varchar(4) := current_setting('hope.s3_dba_04.jobcode');
    v_blocked boolean;
    v_message text;
BEGIN
    v_blocked := false;
    BEGIN
        UPDATE public.department SET is_deleted = true WHERE deptcode = v_deptcode;
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'Cannot delete department row: 1 active related record(s) still exist.' THEN
            RAISE EXCEPTION 'unexpected Department restriction: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked OR (SELECT is_deleted FROM public.department WHERE deptcode = v_deptcode) THEN
        RAISE EXCEPTION 'active Job History did not protect its Department';
    END IF;

    v_blocked := false;
    BEGIN
        UPDATE public.job SET is_deleted = true WHERE jobcode = v_jobcode;
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'Cannot delete job row: 1 active related record(s) still exist.' THEN
            RAISE EXCEPTION 'unexpected Job restriction: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked OR (SELECT is_deleted FROM public.job WHERE jobcode = v_jobcode) THEN
        RAISE EXCEPTION 'active Job History did not protect its Job';
    END IF;

    v_blocked := false;
    BEGIN
        UPDATE public.employee SET is_deleted = true WHERE empno = v_empno;
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'Cannot delete employee row: 1 active related record(s) still exist.' THEN
            RAISE EXCEPTION 'unexpected Employee restriction: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked OR (SELECT is_deleted FROM public.employee WHERE empno = v_empno) THEN
        RAISE EXCEPTION 'active Job History did not protect its Employee';
    END IF;

    UPDATE public.jobhistory SET is_deleted = true WHERE empno = v_empno AND effdate = DATE '2090-01-01';
    UPDATE public.department SET is_deleted = true WHERE deptcode = v_deptcode;
    v_blocked := false;
    BEGIN
        INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
        VALUES (v_empno, v_jobcode, DATE '2090-01-02', 51000, v_deptcode);
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'active_parent_required' THEN
            RAISE EXCEPTION 'inactive Department insert failed unexpectedly: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'active Job History was allowed to reference an inactive Department';
    END IF;
    UPDATE public.department SET is_deleted = false WHERE deptcode = v_deptcode;

    UPDATE public.job SET is_deleted = true WHERE jobcode = v_jobcode;
    v_blocked := false;
    BEGIN
        INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
        VALUES (v_empno, v_jobcode, DATE '2090-01-03', 52000, v_deptcode);
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'active_parent_required' THEN
            RAISE EXCEPTION 'inactive Job insert failed unexpectedly: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'active Job History was allowed to reference an inactive Job';
    END IF;
    UPDATE public.job SET is_deleted = false WHERE jobcode = v_jobcode;

    UPDATE public.employee SET is_deleted = true WHERE empno = v_empno;
    v_blocked := false;
    BEGIN
        INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
        VALUES (v_empno, v_jobcode, DATE '2090-01-04', 53000, v_deptcode);
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'active_parent_required' THEN
            RAISE EXCEPTION 'inactive Employee history insert failed unexpectedly: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'active Job History was allowed to reference an inactive Employee';
    END IF;

    v_blocked := false;
    BEGIN
        INSERT INTO public.sales (transno, salesdate, custno, empno)
        VALUES (current_setting('hope.s3_dba_04.transno'), CURRENT_DATE,
                current_setting('hope.s3_dba_04.custno'), v_empno);
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'active_parent_required' THEN
            RAISE EXCEPTION 'inactive Employee sale insert failed unexpectedly: %', v_message;
        END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'active Sale was allowed to reference an inactive Employee';
    END IF;

    IF EXISTS (SELECT 1 FROM public.jobhistory WHERE empno = v_empno AND effdate >= DATE '2090-01-02' AND NOT is_deleted)
       OR EXISTS (SELECT 1 FROM public.sales WHERE transno = current_setting('hope.s3_dba_04.transno')) THEN
        RAISE EXCEPTION 'rejected inactive-parent writes left active child rows';
    END IF;
END;
$test$;

ROLLBACK;
