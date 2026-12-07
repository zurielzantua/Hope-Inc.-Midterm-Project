-- S4-DEV-01: edit a Sale header and reprice its active line snapshots atomically.
-- Requires the S4-DBA-01 unit-price snapshot and Sales totals migration.
-- The function is service-role-only; application code must also enforce edit_sale.
-- Inactive (soft-deleted) lines are never price-checked or repriced. When the
-- Sale date changes, their now-stale snapshot is cleared to NULL so that a later
-- restore re-snapshots the price at the Sale's current date (or is refused if no
-- eligible price exists), exactly like the existing restore path.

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
        IF NOT v_authorized_reprice
           AND NOT (OLD.is_deleted AND NOT NEW.is_deleted AND OLD.unitprice IS NULL) THEN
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

            UPDATE public.salesdetail AS d
               SET unitprice = NULL
             WHERE d.transno = p_transno
               AND d.is_deleted
               AND d.unitprice IS NOT NULL;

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
    'Atomically edits an active Sale header; when its date changes, re-snapshots every active Sale Detail from Price History at that date and clears inactive lines'' stale snapshots so a restore re-prices them. Fails without changing anything if any active line has no eligible non-NULL price; inactive lines are not price-checked.';
