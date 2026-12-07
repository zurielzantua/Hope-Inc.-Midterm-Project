BEGIN;

-- S4-DBA-05: prevent active Details and Payments from racing with Sale deactivation.
-- Lock child relations before parents. NOWAIT makes active writes abort this
-- transaction instead of leaving a cross-table wait cycle across foreign keys.
LOCK TABLE public.salesdetail, public.payment, public.sales, public.pricehist,
           public.customer, public.product
    IN SHARE ROW EXCLUSIVE MODE NOWAIT;

DO $preflight$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.salesdetail AS d
        JOIN public.sales AS s ON s.transno = d.transno
        WHERE NOT d.is_deleted AND s.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 's4_dba_05_preflight_active_detail_on_inactive_sale';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.payment AS p
        JOIN public.sales AS s ON s.transno = p.transno
        WHERE NOT p.is_deleted AND s.is_deleted
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 's4_dba_05_preflight_active_payment_on_inactive_sale';
    END IF;
    IF EXISTS (SELECT 1 FROM public.payment WHERE NOT is_deleted AND transno IS NULL) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 's4_dba_05_preflight_active_payment_without_sale';
    END IF;
END;
$preflight$;

ALTER TABLE public.payment
    ADD CONSTRAINT payment_active_transno_required
    CHECK (is_deleted OR transno IS NOT NULL) NOT VALID;
ALTER TABLE public.payment
    VALIDATE CONSTRAINT payment_active_transno_required;

CREATE OR REPLACE FUNCTION public.trg_require_active_parent()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_parent_is_deleted boolean;
BEGIN
    IF NEW.is_deleted THEN
        RETURN NEW;
    END IF;

    CASE TG_TABLE_NAME
        WHEN 'sales' THEN
            IF NEW.custno IS NULL THEN
                RETURN NEW;
            END IF;
            SELECT c.is_deleted
              INTO v_parent_is_deleted
              FROM public.customer AS c
             WHERE c.custno = NEW.custno
             FOR UPDATE;
        WHEN 'salesdetail' THEN
            SELECT s.is_deleted
              INTO v_parent_is_deleted
              FROM public.sales AS s
             WHERE s.transno = NEW.transno
             FOR UPDATE;
            IF FOUND AND v_parent_is_deleted THEN
                RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
            END IF;
            SELECT p.is_deleted
              INTO v_parent_is_deleted
              FROM public.product AS p
             WHERE p.prodcode = NEW.prodcode
             FOR UPDATE;
        WHEN 'payment' THEN
            IF NEW.transno IS NULL THEN
                RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
            END IF;
            SELECT s.is_deleted
              INTO v_parent_is_deleted
              FROM public.sales AS s
             WHERE s.transno = NEW.transno
             FOR UPDATE;
        WHEN 'pricehist' THEN
            SELECT p.is_deleted
              INTO v_parent_is_deleted
              FROM public.product AS p
             WHERE p.prodcode = NEW.prodcode
             FOR UPDATE;
        ELSE
            RAISE EXCEPTION USING ERRCODE = '0A000', MESSAGE = 'active_parent_guard_unsupported_table';
    END CASE;

    -- Missing parents are left to their foreign keys; found inactive parents are rejected here.
    IF FOUND AND v_parent_is_deleted THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'active_parent_required';
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS salesdetail_bi_require_active_product ON public.salesdetail;
CREATE TRIGGER salesdetail_bi_require_active_product
    BEFORE INSERT OR UPDATE OF transno, prodcode, is_deleted ON public.salesdetail
    FOR EACH ROW EXECUTE FUNCTION public.trg_require_active_parent();

CREATE TRIGGER payment_bi_require_active_sale
    BEFORE INSERT OR UPDATE OF transno, is_deleted ON public.payment
    FOR EACH ROW EXECUTE FUNCTION public.trg_require_active_parent();

COMMENT ON CONSTRAINT payment_active_transno_required ON public.payment IS
    'Every active Payment must reference its Sale; inactive legacy rows may retain NULL transno.';

COMMIT;
