-- S3-DBA-05 regression checks for deterministic synthetic HR demo data.
-- Run after migrations and supabase/seed.sql on a disposable database.

\set ON_ERROR_STOP on
SET ROLE service_role;

DO $test$
DECLARE
    v_jobcode varchar(4);
    v_deptcode varchar(4);
    v_effdate date;
BEGIN
    IF (SELECT count(*) FROM public.department WHERE deptcode LIKE 'Q9%') <> 3
       OR (SELECT count(*) FROM public.job WHERE jobcode LIKE 'Q9%') <> 4
       OR (SELECT count(*) FROM public.employee WHERE empno LIKE 'Q9%') <> 6
       OR (SELECT count(*) FROM public.jobhistory WHERE empno LIKE 'Q9%') <> 7 THEN
        RAISE EXCEPTION 'HR demo fixture counts do not match the deterministic seed';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.employee WHERE empno = 'Q9001' AND NOT is_deleted AND sepdate IS NULL)
       OR NOT EXISTS (SELECT 1 FROM public.employee WHERE empno = 'Q9002' AND NOT is_deleted AND sepdate IS NOT NULL)
       OR NOT EXISTS (SELECT 1 FROM public.employee WHERE empno = 'Q9003' AND is_deleted)
       OR NOT EXISTS (SELECT 1 FROM public.employee WHERE empno = 'Q9005' AND NOT is_deleted)
       OR EXISTS (SELECT 1 FROM public.jobhistory WHERE empno = 'Q9005') THEN
        RAISE EXCEPTION 'active, separated, deleted or no-history Employee cases are missing';
    END IF;

    -- Guide E-004 watch-out: one Employee is both separated and soft-deleted,
    -- with a valid separation date and only soft-deleted history.
    IF NOT EXISTS (
        SELECT 1 FROM public.employee
         WHERE empno = 'Q9006' AND is_deleted
           AND sepdate IS NOT NULL AND sepdate >= hiredate
    ) OR EXISTS (
        SELECT 1 FROM public.jobhistory WHERE empno = 'Q9006' AND NOT is_deleted
    ) OR NOT EXISTS (
        SELECT 1 FROM public.jobhistory WHERE empno = 'Q9006' AND is_deleted
    ) THEN
        RAISE EXCEPTION 'separated-and-deleted Employee fixture (E-004) is missing or inconsistent';
    END IF;

    IF EXISTS (SELECT 1 FROM public.employee WHERE empno LIKE 'Q9%' AND sepdate < hiredate) THEN
        RAISE EXCEPTION 'HR demo seed has a separation date before the hire date';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.jobhistory WHERE empno = 'Q9003' AND jobcode = 'Q914' AND deptcode = 'Q93' AND is_deleted)
       OR NOT EXISTS (SELECT 1 FROM public.department WHERE deptcode = 'Q93' AND is_deleted)
       OR NOT EXISTS (SELECT 1 FROM public.job WHERE jobcode = 'Q914' AND is_deleted)
       OR EXISTS (SELECT 1 FROM public.department WHERE deptcode IN ('Q91', 'Q92') AND is_deleted)
       OR EXISTS (SELECT 1 FROM public.job WHERE jobcode IN ('Q911', 'Q912', 'Q913') AND is_deleted) THEN
        RAISE EXCEPTION 'soft-deleted fixture parents must retain only their soft-deleted history links';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.jobhistory
         WHERE empno LIKE 'Q9%'
         GROUP BY empno, effdate
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'HR demo seed violates one Job History row per employee/effective date';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h JOIN public.employee AS e ON e.empno = h.empno
         WHERE h.empno LIKE 'Q9%' AND NOT h.is_deleted AND e.is_deleted
    ) OR EXISTS (
        SELECT 1 FROM public.jobhistory AS h JOIN public.job AS j ON j.jobcode = h.jobcode
         WHERE h.empno LIKE 'Q9%' AND NOT h.is_deleted AND j.is_deleted
    ) OR EXISTS (
        SELECT 1 FROM public.jobhistory AS h JOIN public.department AS d ON d.deptcode = h.deptcode
         WHERE h.empno LIKE 'Q9%' AND NOT h.is_deleted AND d.is_deleted
    ) THEN
        RAISE EXCEPTION 'active Job History references a deleted demo parent';
    END IF;

    SELECT jobcode, deptcode, effdate INTO v_jobcode, v_deptcode, v_effdate
      FROM public.employee_current_job WHERE empno = 'Q9001';
    IF v_jobcode IS DISTINCT FROM 'Q912'
       OR v_deptcode IS DISTINCT FROM 'Q91'
       OR v_effdate IS DISTINCT FROM DATE '2025-06-01' THEN
        RAISE EXCEPTION 'current-position fixture does not select the latest eligible assignment';
    END IF;

    SELECT jobcode, effdate INTO v_jobcode, v_effdate
      FROM public.employee_current_job WHERE empno = 'Q9004';
    IF v_jobcode IS DISTINCT FROM 'Q911' OR v_effdate IS DISTINCT FROM DATE '2022-05-01' THEN
        RAISE EXCEPTION 'future-dated assignment was incorrectly selected as current';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.employee_current_job
         WHERE empno = 'Q9005' AND jobcode IS NULL AND deptcode IS NULL AND effdate IS NULL
    ) THEN
        RAISE EXCEPTION 'employee without Job History must have no derived current position';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'employee_current_job' AND column_name = 'salary'
    ) THEN
        RAISE EXCEPTION 'current-position view must not expose salary';
    END IF;
END;
$test$;

RESET ROLE;
