-- S3-DBA-02 (HR validation): an Employee's separation date cannot precede the
-- hire date (guide §4.2). NULL separation date = still employed.
--
-- Added NOT VALID first so the check applies to new writes immediately.
-- VALIDATE then scans existing rows; it runs only after an explicit pre-check
-- that names any violating employees, so a shared database with bad legacy
-- rows fails with an actionable message and no data is changed.
-- Static check of the sample data: all 32 HopeDB employees
-- (20261019000001_hope_base_tables.sql / HopeDB_audit.sql.txt) and the S3-DBA-05
-- demo seed satisfy the rule. The 5 separated HopeDB employees
-- (00015, 00019, 00023, 00053, 00059) all separate after their hire date.

ALTER TABLE public.employee
    ADD CONSTRAINT employee_sepdate_after_hiredate_ck
    CHECK (sepdate IS NULL OR sepdate >= hiredate) NOT VALID;

DO $$
DECLARE
    v_bad text;
BEGIN
    SELECT string_agg(empno || ' (hired ' || hiredate || ', separated ' || sepdate || ')', ', ' ORDER BY empno)
      INTO v_bad
      FROM public.employee
     WHERE sepdate IS NOT NULL
       AND hiredate IS NOT NULL
       AND sepdate < hiredate;
    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION
            'EMPLOYEE rows have a separation date before the hire date; correct them before applying S3-DBA-02: %', v_bad;
    END IF;
END;
$$;

ALTER TABLE public.employee
    VALIDATE CONSTRAINT employee_sepdate_after_hiredate_ck;

COMMENT ON CONSTRAINT employee_sepdate_after_hiredate_ck ON public.employee IS
    'Separation date, when present, must be on or after the hire date (guide §4.2).';
