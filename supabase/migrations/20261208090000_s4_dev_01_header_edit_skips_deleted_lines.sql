-- S4-DEV-01 follow-up: a Sale header edit must not touch soft-deleted lines.
-- Forward-only fix for 20261206140000_s4_dev_01_sales_header_edit.sql, which is
-- already published. That version cleared the unit price of inactive lines when
-- the Sale date changed, and the extra UPDATE replaced their DELETE stamp with
-- EDIT. Now:
--   * update_sale_and_reprice price-checks and reprices active lines only
--     (AND NOT d.is_deleted) and never updates inactive lines, so their
--     snapshot and DELETE stamp are kept;
--   * restoring a line always re-snapshots its unit price from Price History
--     at the Sale's current date (or is refused when no eligible price exists),
--     so a line deleted before a date change cannot come back with a stale
--     price.
-- Both functions are replaced in place; no table data changes. The LOCK TABLE
-- inside update_sale_and_reprice runs within the function call's transaction.

CREATE OR REPLACE FUNCTION public.trg_snapshot_salesdetail_unitprice()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_salesdate date;
    v_unitprice numeric(10,2);
    v_authorized_reprice boolean := false;
BEGIN
    IF TG_OP = 'UPDATE'
       AND NEW.transno IS NOT DISTINCT FROM OLD.transno
       AND NEW.prodcode IS NOT DISTINCT FROM OLD.prodcode THEN
        IF NEW.unitprice IS DISTINCT FROM OLD.unitprice THEN
            v_authorized_reprice :=
                current_user = 'service_role'
                AND COALESCE(
                    current_setting('hope.sale_reprice_transno', true) = NEW.transno,
                    false
                );
            IF NOT v_authorized_reprice THEN
                RAISE EXCEPTION USING
                    ERRCODE = '23514',
                    MESSAGE = 'sale_detail_unitprice_immutable';
            END IF;
        END IF;
        -- A restore always re-snapshots at the Sale's current date.
        IF NOT v_authorized_reprice
           AND NOT (OLD.is_deleted AND NOT NEW.is_deleted) THEN
            RETURN NEW;
        END IF;
    END IF;

    IF NEW.is_deleted THEN
        NEW.unitprice := NULL;
        RETURN NEW;
    END IF;

    SELECT s.salesdate
      INTO v_salesdate
      FROM public.sales AS s
     WHERE s.transno = NEW.transno;
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    SELECT h.unitprice
      INTO v_unitprice
      FROM public.pricehist_active AS h
     WHERE h.prodcode = NEW.prodcode
       AND h.effdate <= v_salesdate
     ORDER BY h.effdate DESC
     LIMIT 1;
    IF v_unitprice IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'sale_detail_price_not_available';
    END IF;

    NEW.unitprice := v_unitprice;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_sale_and_reprice(
    p_transno varchar(8),
    p_salesdate date,
    p_custno varchar(5),
    p_empno varchar(5)
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_current_salesdate date;
    v_previous_reprice_transno text;
    v_date_changed boolean;
BEGIN
    IF current_user <> 'service_role' THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'service_role_required';
    END IF;
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$'
       OR p_salesdate IS NULL OR p_custno IS NULL OR p_empno IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_sale_header';
    END IF;

    SELECT s.salesdate
      INTO v_current_salesdate
      FROM public.sales AS s
     WHERE s.transno = p_transno
       AND NOT s.is_deleted
     FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;

    v_date_changed := p_salesdate IS DISTINCT FROM v_current_salesdate;

    IF v_date_changed THEN
        LOCK TABLE public.pricehist IN SHARE MODE;
    END IF;

    IF v_date_changed AND EXISTS (
        SELECT 1
          FROM public.salesdetail AS d
          LEFT JOIN LATERAL (
              SELECT h.unitprice
                FROM public.pricehist_active AS h
               WHERE h.prodcode = d.prodcode
                 AND h.effdate <= p_salesdate
               ORDER BY h.effdate DESC
               LIMIT 1
          ) AS latest ON true
         WHERE d.transno = p_transno
           AND NOT d.is_deleted
           AND latest.unitprice IS NULL
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'sale_detail_price_not_available';
    END IF;

    v_previous_reprice_transno := current_setting('hope.sale_reprice_transno', true);
    IF v_date_changed THEN
        PERFORM pg_catalog.set_config('hope.sale_reprice_transno', p_transno, true);
    END IF;

    BEGIN
        UPDATE public.sales AS s
           SET salesdate = p_salesdate,
               custno = p_custno,
               empno = p_empno
         WHERE s.transno = p_transno
           AND NOT s.is_deleted;
        IF NOT FOUND THEN
            IF v_date_changed THEN
                PERFORM pg_catalog.set_config(
                    'hope.sale_reprice_transno',
                    COALESCE(v_previous_reprice_transno, ''),
                    true
                );
            END IF;
            RETURN false;
        END IF;

        IF v_date_changed THEN
            UPDATE public.salesdetail AS d
               SET unitprice = (
                   SELECT h.unitprice
                     FROM public.pricehist_active AS h
                    WHERE h.prodcode = d.prodcode
                      AND h.effdate <= p_salesdate
                    ORDER BY h.effdate DESC
                    LIMIT 1
               )
             WHERE d.transno = p_transno
               AND NOT d.is_deleted;

            PERFORM pg_catalog.set_config(
                'hope.sale_reprice_transno',
                COALESCE(v_previous_reprice_transno, ''),
                true
            );
        END IF;
    EXCEPTION WHEN OTHERS THEN
        IF v_date_changed THEN
            PERFORM pg_catalog.set_config(
                'hope.sale_reprice_transno',
                COALESCE(v_previous_reprice_transno, ''),
                true
            );
        END IF;
        RAISE;
    END;

    RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.update_sale_and_reprice(varchar, date, varchar, varchar)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_sale_and_reprice(varchar, date, varchar, varchar)
    TO service_role;

COMMENT ON FUNCTION public.update_sale_and_reprice(varchar, date, varchar, varchar) IS
    'Atomically edits an active Sale header; when its date changes, re-snapshots every active Sale Detail from Price History at that date. Inactive lines are neither price-checked nor updated (their snapshot and DELETE stamp are kept); restoring a line re-snapshots it at the Sale''s current date. Fails without changing anything if any active line has no eligible non-NULL price.';
