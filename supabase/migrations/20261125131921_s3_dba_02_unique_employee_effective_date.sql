-- S3-DBA-02: each employee has at most one Job History row per effective date.
-- Stop without changing data if a shared database already contains duplicates.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
          FROM public.jobhistory
         GROUP BY empno, effdate
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION
            'JOBHISTORY has duplicate employee/effective-date rows; resolve them before applying S3-DBA-02.';
    END IF;
END;
$$;

ALTER TABLE public.jobhistory
    ADD CONSTRAINT jobhistory_empno_effdate_key UNIQUE (empno, effdate);

COMMENT ON CONSTRAINT jobhistory_empno_effdate_key ON public.jobhistory IS
    'Allows only one Job History row for an employee on each effective date, including inactive history.';
