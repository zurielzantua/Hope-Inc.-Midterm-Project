-- S3-DBA-02 regression test: separation date must not precede hire date.
-- Run in a disposable database after all migrations. Fixtures roll back.

\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
    v_constraint text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
         WHERE conrelid = 'public.employee'::regclass
           AND conname = 'employee_sepdate_after_hiredate_ck'
           AND contype = 'c'
           AND convalidated
    ) THEN
        RAISE EXCEPTION 'employee_sepdate_after_hiredate_ck is missing or not validated';
    END IF;

    IF EXISTS (SELECT 1 FROM public.employee WHERE sepdate < hiredate) THEN
        RAISE EXCEPTION 'existing Employee data violates the separation/hire date rule';
    END IF;

    -- Allowed: still employed, separated on the hire date, separated later.
    INSERT INTO public.employee (empno, lastname, firstname, gender, hiredate, sepdate)
    VALUES
        ('Z9201', 'Sep', 'Open', 'M', DATE '2024-01-10', NULL),
        ('Z9202', 'Sep', 'Same', 'F', DATE '2024-01-10', DATE '2024-01-10'),
        ('Z9203', 'Sep', 'Later', 'M', DATE '2024-01-10', DATE '2025-06-30');

    -- Rejected on insert.
    BEGIN
        INSERT INTO public.employee (empno, lastname, firstname, gender, hiredate, sepdate)
        VALUES ('Z9204', 'Sep', 'Before', 'F', DATE '2024-01-10', DATE '2024-01-09');
        RAISE EXCEPTION 'a separation date before the hire date was accepted on insert';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    END;
    IF v_constraint IS DISTINCT FROM 'employee_sepdate_after_hiredate_ck' THEN
        RAISE EXCEPTION 'insert was rejected by an unexpected constraint: %', v_constraint;
    END IF;

    -- Rejected on update of either date.
    v_constraint := NULL;
    BEGIN
        UPDATE public.employee SET sepdate = DATE '2023-12-31' WHERE empno = 'Z9201';
        RAISE EXCEPTION 'a separation date before the hire date was accepted on update';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    END;
    IF v_constraint IS DISTINCT FROM 'employee_sepdate_after_hiredate_ck' THEN
        RAISE EXCEPTION 'sepdate update was rejected by an unexpected constraint: %', v_constraint;
    END IF;

    v_constraint := NULL;
    BEGIN
        UPDATE public.employee SET hiredate = DATE '2025-07-01' WHERE empno = 'Z9203';
        RAISE EXCEPTION 'moving the hire date after the separation date was accepted';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    END;
    IF v_constraint IS DISTINCT FROM 'employee_sepdate_after_hiredate_ck' THEN
        RAISE EXCEPTION 'hiredate update was rejected by an unexpected constraint: %', v_constraint;
    END IF;

    -- Clearing the separation date (re-hire/undo) stays allowed.
    UPDATE public.employee SET sepdate = NULL WHERE empno = 'Z9203';
END;
$test$;

ROLLBACK;
