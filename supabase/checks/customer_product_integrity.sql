-- S2-DBA-08: read-only Customer and Product data check.
-- Run with psql as a database owner after the Sprint 2 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/customer_product_integrity.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- Required Customer fields are present (guide 3.3).
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.customer WHERE nullif(trim(custname), '') IS NULL OR nullif(trim(address), '') IS NULL OR payterm IS NULL) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% customers are missing a name, address or payment terms', findings;
    END IF;

    -- Required Product fields are present (guide 3.4).
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.product WHERE nullif(trim(description), '') IS NULL OR unit IS NULL) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% products are missing a description or unit', findings;
    END IF;

    -- A deleted product keeps no active price rows (S2-DBA-04 parent rule).
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.product p JOIN public.pricehist h ON h.prodcode = p.prodcode WHERE p.is_deleted AND NOT h.is_deleted) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% deleted products still have active price rows', findings;
    END IF;

    -- A deleted customer keeps no active sales.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.customer c JOIN public.sales s ON s.custno = c.custno WHERE c.is_deleted AND NOT s.is_deleted) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% deleted customers still have active sales', findings;
    END IF;

END;
$check$;

ROLLBACK;
