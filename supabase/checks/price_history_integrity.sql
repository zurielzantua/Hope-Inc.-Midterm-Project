-- S2-DBA-07: read-only Product and Price History integrity check.
-- Run with psql as a database owner after the Sprint 2 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/price_history_integrity.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- 1. Active price rows must belong to an active product and carry a positive price.
    SELECT count(*) INTO findings
      FROM public.pricehist AS h
      LEFT JOIN public.product AS p ON p.prodcode = h.prodcode
     WHERE NOT h.is_deleted
       AND (p.prodcode IS NULL OR h.unitprice IS NULL OR h.unitprice <= 0);
    IF findings > 0 THEN
        RAISE EXCEPTION '% active price rows have no product or a missing/non-positive price', findings;
    END IF;

    -- 2. The single-product lookup must equal the latest active price on or before the date.
    WITH expected AS (
        SELECT p.prodcode,
               (SELECT h.unitprice
                  FROM public.pricehist AS h
                 WHERE h.prodcode = p.prodcode AND NOT h.is_deleted
                   AND h.effdate <= current_date
                 ORDER BY h.effdate DESC
                 LIMIT 1) AS unitprice
          FROM public.product AS p
         WHERE NOT p.is_deleted
    )
    SELECT count(*) INTO findings
      FROM expected
     WHERE public.product_price_as_of(expected.prodcode, current_date) IS DISTINCT FROM expected.unitprice;
    IF findings > 0 THEN
        RAISE EXCEPTION '% products return a current price that differs from their Price History', findings;
    END IF;

    -- 3. The batch lookup used by the Product list must agree with the single lookup.
    SELECT count(*) INTO findings
      FROM public.product AS p
      LEFT JOIN public.product_prices_as_of(
               ARRAY(SELECT prodcode FROM public.product WHERE NOT is_deleted), current_date) AS batch
             ON batch.prodcode = p.prodcode
     WHERE NOT p.is_deleted
       AND batch.unitprice IS DISTINCT FROM public.product_price_as_of(p.prodcode, current_date);
    IF findings > 0 THEN
        RAISE EXCEPTION '% products disagree between the batch and single price lookups', findings;
    END IF;
END;
$check$;

ROLLBACK;
