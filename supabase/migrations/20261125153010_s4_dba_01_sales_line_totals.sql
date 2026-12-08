BEGIN;

-- S4-DBA-01: snapshot each Sale Detail's effective price so later Price History
-- corrections cannot rewrite historical Sales amounts. Legacy rows without an
-- eligible price remain explicitly unpriced instead of receiving an invented value.
LOCK TABLE public.salesdetail, public.sales, public.pricehist
    IN SHARE ROW EXCLUSIVE MODE NOWAIT;

ALTER TABLE public.salesdetail
    ADD COLUMN unitprice numeric(10,2);

UPDATE public.salesdetail AS d
   SET unitprice = priced.unitprice
  FROM (
      SELECT d2.transno, d2.prodcode, p.unitprice
        FROM public.salesdetail AS d2
        JOIN public.sales AS s USING (transno)
        CROSS JOIN LATERAL (
            SELECT h.unitprice
              FROM public.pricehist_active AS h
             WHERE h.prodcode = d2.prodcode
               AND h.effdate <= s.salesdate
             ORDER BY h.effdate DESC
             LIMIT 1
        ) AS p
  ) AS priced
 WHERE d.transno = priced.transno
   AND d.prodcode = priced.prodcode;

ALTER TABLE public.salesdetail
    ADD CONSTRAINT salesdetail_unitprice_positive_ck
    CHECK (unitprice IS NULL OR unitprice > 0);

CREATE FUNCTION public.trg_snapshot_salesdetail_unitprice()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_salesdate date;
    v_unitprice numeric(10,2);
BEGIN
    IF TG_OP = 'UPDATE'
       AND NEW.transno IS NOT DISTINCT FROM OLD.transno
       AND NEW.prodcode IS NOT DISTINCT FROM OLD.prodcode THEN
        IF NEW.unitprice IS DISTINCT FROM OLD.unitprice THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'sale_detail_unitprice_immutable';
        END IF;
        IF NOT (OLD.is_deleted AND NOT NEW.is_deleted AND OLD.unitprice IS NULL) THEN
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
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'sale_detail_price_not_available';
    END IF;

    NEW.unitprice := v_unitprice;
    RETURN NEW;
END;
$function$;

CREATE TRIGGER salesdetail_biu_snapshot_unitprice
    BEFORE INSERT OR UPDATE OF transno, prodcode, unitprice, is_deleted
    ON public.salesdetail
    FOR EACH ROW
    EXECUTE FUNCTION public.trg_snapshot_salesdetail_unitprice();

CREATE VIEW public.v_saleline
WITH (security_invoker = true)
AS
SELECT s.transno,
       s.salesdate,
       s.custno,
       s.empno,
       d.prodcode,
       d.quantity,
       d.unitprice::text AS unitprice,
       CASE
           WHEN d.unitprice IS NULL OR d.quantity IS NULL THEN NULL::text
           ELSE round(d.quantity * d.unitprice, 2)::text
       END AS linetotal
  FROM public.sales AS s
  JOIN public.salesdetail AS d ON d.transno = s.transno
 WHERE NOT s.is_deleted
   AND NOT d.is_deleted;

CREATE VIEW public.sales_totals
WITH (security_invoker = true)
AS
SELECT s.transno,
       CASE
           WHEN count(l.prodcode) FILTER (WHERE l.linetotal IS NULL) > 0 THEN NULL::text
           ELSE coalesce(sum(l.linetotal::numeric), 0.00::numeric)::text
       END AS total_amount,
       count(l.prodcode) FILTER (WHERE l.linetotal IS NULL)::integer AS unpriced_line_count
  FROM public.sales AS s
  LEFT JOIN public.v_saleline AS l ON l.transno = s.transno
 GROUP BY s.transno;

REVOKE ALL ON TABLE public.v_saleline, public.sales_totals FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.v_saleline, public.sales_totals TO service_role;

COMMENT ON COLUMN public.salesdetail.unitprice IS
    'Unit-price snapshot effective on the Sale date; NULL is retained only for legacy lines with no eligible historical price.';
COMMENT ON VIEW public.v_saleline IS
    'One row per active Sale Detail; unit price is snapshotted at line creation so later Price History edits do not alter past Sales.';
COMMENT ON VIEW public.sales_totals IS
    'Active line totals from snapshotted unit prices; incomplete legacy Sales have NULL totals and a positive unpriced-line count.';

COMMIT;
