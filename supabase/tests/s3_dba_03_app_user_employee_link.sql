-- S3-DBA-03 regression test. Run in a disposable database after all migrations.
-- All Auth, profile, and permission fixtures roll back.

\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
    v_role_id bigint;
    v_without_employee uuid := 'a3b1f012-0000-4000-8000-000000000001';
    v_with_employee uuid := 'a3b1f012-0000-4000-8000-000000000002';
    v_invalid_employee uuid := 'a3b1f012-0000-4000-8000-000000000003';
    v_second_account uuid := 'a3b1f012-0000-4000-8000-000000000004';
    v_constraint text;
BEGIN
    SELECT role_id INTO v_role_id FROM public.role WHERE role_code = 'user' AND NOT is_deleted;
    IF v_role_id IS NULL THEN
        RAISE EXCEPTION 'the User role fixture is missing';
    END IF;

    INSERT INTO auth.users (id, email) VALUES
        (v_without_employee, 's3-dba03-no-employee@example.test'),
        (v_with_employee, 's3-dba03-linked@example.test'),
        (v_invalid_employee, 's3-dba03-invalid@example.test'),
        (v_second_account, 's3-dba03-second-linked@example.test');

    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state)
    VALUES (v_without_employee, 'No', 'Employee', 's3-dba03-no-employee@example.test', v_role_id, 'approved');

    IF NOT EXISTS (
        SELECT 1 FROM public.app_user
         WHERE auth_user_id = v_without_employee AND empno IS NULL
    ) THEN
        RAISE EXCEPTION 'existing-style accounts without employees must remain valid';
    END IF;

    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state, empno)
    VALUES (v_with_employee, 'Linked', 'Employee', 's3-dba03-linked@example.test', v_role_id, 'approved', '00001');

    IF NOT EXISTS (
        SELECT 1 FROM public.app_user
         WHERE auth_user_id = v_with_employee AND empno = '00001'
    ) THEN
        RAISE EXCEPTION 'valid employee association was not persisted';
    END IF;

    INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state, empno)
    VALUES (v_second_account, 'Second', 'Linked', 's3-dba03-second-linked@example.test', v_role_id, 'approved', '00001');

    IF (SELECT count(*) FROM public.app_user WHERE empno = '00001') <> 2 THEN
        RAISE EXCEPTION 'multiple application accounts must be allowed to reference one employee';
    END IF;

    BEGIN
        INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state, empno)
        VALUES (v_invalid_employee, 'Invalid', 'Employee', 's3-dba03-invalid@example.test', v_role_id, 'approved', 'NOPE');
    EXCEPTION WHEN foreign_key_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    END;
    IF v_constraint IS DISTINCT FROM 'app_user_empno_fkey' THEN
        RAISE EXCEPTION 'invalid Employee link did not fail through the expected foreign key';
    END IF;

    IF EXISTS (SELECT 1 FROM public.user_permission WHERE auth_user_id IN (v_without_employee, v_with_employee)) THEN
        RAISE EXCEPTION 'linking an Employee must not grant HR or salary permissions';
    END IF;
END;
$test$;

ROLLBACK;
