-- S3-DBA-04: serialize active HR child writes against parent soft deletion.
-- Apply as a normal transactional migration; do not run statement-by-statement.

LOCK TABLE public.employee, public.department, public.job, public.jobhistory, public.sales
    IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h
        JOIN public.employee AS e ON e.empno = h.empno
        WHERE NOT h.is_deleted AND e.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_jobhistory_for_inactive_employee';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h
        JOIN public.job AS j ON j.jobcode = h.jobcode
        WHERE NOT h.is_deleted AND j.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_jobhistory_for_inactive_job';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h
        JOIN public.department AS d ON d.deptcode = h.deptcode
        WHERE NOT h.is_deleted AND d.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_jobhistory_for_inactive_department';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.sales AS s
        JOIN public.employee AS e ON e.empno = s.empno
        WHERE NOT s.is_deleted AND e.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_sales_for_inactive_employee';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_require_active_hr_parents()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_parent_is_deleted boolean;
BEGIN
    IF NEW.is_deleted THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'jobhistory' THEN
        -- Lock parent rows in a fixed order so concurrent history writes agree.
        SELECT e.is_deleted INTO v_parent_is_deleted
          FROM public.employee AS e
         WHERE e.empno = NEW.empno
         FOR UPDATE;
        IF FOUND AND v_parent_is_deleted THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
        END IF;

        SELECT j.is_deleted INTO v_parent_is_deleted
          FROM public.job AS j
         WHERE j.jobcode = NEW.jobcode
         FOR UPDATE;
        IF FOUND AND v_parent_is_deleted THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
        END IF;

        IF NEW.deptcode IS NOT NULL THEN
            SELECT d.is_deleted INTO v_parent_is_deleted
              FROM public.department AS d
             WHERE d.deptcode = NEW.deptcode
             FOR UPDATE;
            IF FOUND AND v_parent_is_deleted THEN
                RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
            END IF;
        END IF;
    ELSIF TG_TABLE_NAME = 'sales' THEN
        IF NEW.empno IS NULL THEN
            RETURN NEW;
        END IF;
        SELECT e.is_deleted INTO v_parent_is_deleted
          FROM public.employee AS e
         WHERE e.empno = NEW.empno
         FOR UPDATE;
        IF FOUND AND v_parent_is_deleted THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
        END IF;
    ELSE
        RAISE EXCEPTION USING ERRCODE = '0A000', MESSAGE = 'active_hr_parent_guard_unsupported_table';
    END IF;

    -- Missing parent rows are left to the existing foreign-key constraints.
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS jobhistory_bi_require_active_hr_parents ON public.jobhistory;
CREATE TRIGGER jobhistory_bi_require_active_hr_parents
    BEFORE INSERT OR UPDATE OF empno, jobcode, deptcode, is_deleted ON public.jobhistory
    FOR EACH ROW EXECUTE FUNCTION public.trg_require_active_hr_parents();

DROP TRIGGER IF EXISTS sales_bi_require_active_employee ON public.sales;
CREATE TRIGGER sales_bi_require_active_employee
    BEFORE INSERT OR UPDATE OF empno, is_deleted ON public.sales
    FOR EACH ROW EXECUTE FUNCTION public.trg_require_active_hr_parents();
-- S3-DBA-04: serialize active HR child writes against parent soft deletion.
-- Apply as a normal transactional migration; do not run statement-by-statement.

LOCK TABLE public.employee, public.department, public.job, public.jobhistory, public.sales
    IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h
        JOIN public.employee AS e ON e.empno = h.empno
        WHERE NOT h.is_deleted AND e.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_jobhistory_for_inactive_employee';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h
        JOIN public.job AS j ON j.jobcode = h.jobcode
        WHERE NOT h.is_deleted AND j.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_jobhistory_for_inactive_job';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.jobhistory AS h
        JOIN public.department AS d ON d.deptcode = h.deptcode
        WHERE NOT h.is_deleted AND d.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_jobhistory_for_inactive_department';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.sales AS s
        JOIN public.employee AS e ON e.empno = s.empno
        WHERE NOT s.is_deleted AND e.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's3_dba_04_preflight_active_sales_for_inactive_employee';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_require_active_hr_parents()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_parent_is_deleted boolean;
BEGIN
    IF NEW.is_deleted THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'jobhistory' THEN
        -- Lock parent rows in a fixed order so concurrent history writes agree.
        SELECT e.is_deleted INTO v_parent_is_deleted
          FROM public.employee AS e
         WHERE e.empno = NEW.empno
         FOR UPDATE;
        IF FOUND AND v_parent_is_deleted THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
        END IF;

        SELECT j.is_deleted INTO v_parent_is_deleted
          FROM public.job AS j
         WHERE j.jobcode = NEW.jobcode
         FOR UPDATE;
        IF FOUND AND v_parent_is_deleted THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
        END IF;

        IF NEW.deptcode IS NOT NULL THEN
            SELECT d.is_deleted INTO v_parent_is_deleted
              FROM public.department AS d
             WHERE d.deptcode = NEW.deptcode
             FOR UPDATE;
            IF FOUND AND v_parent_is_deleted THEN
                RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
            END IF;
        END IF;
    ELSIF TG_TABLE_NAME = 'sales' THEN
        IF NEW.empno IS NULL THEN
            RETURN NEW;
        END IF;
        SELECT e.is_deleted INTO v_parent_is_deleted
          FROM public.employee AS e
         WHERE e.empno = NEW.empno
         FOR UPDATE;
        IF FOUND AND v_parent_is_deleted THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
        END IF;
    ELSE
        RAISE EXCEPTION USING ERRCODE = '0A000', MESSAGE = 'active_hr_parent_guard_unsupported_table';
    END IF;

    -- Missing parent rows are left to the existing foreign-key constraints.
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS jobhistory_bi_require_active_hr_parents ON public.jobhistory;
CREATE TRIGGER jobhistory_bi_require_active_hr_parents
    BEFORE INSERT OR UPDATE OF empno, jobcode, deptcode, is_deleted ON public.jobhistory
    FOR EACH ROW EXECUTE FUNCTION public.trg_require_active_hr_parents();

DROP TRIGGER IF EXISTS sales_bi_require_active_employee ON public.sales;
CREATE TRIGGER sales_bi_require_active_employee
    BEFORE INSERT OR UPDATE OF empno, is_deleted ON public.sales
    FOR EACH ROW EXECUTE FUNCTION public.trg_require_active_hr_parents();
