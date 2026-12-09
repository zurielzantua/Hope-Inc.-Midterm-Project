-- S4-DBA-08: read-only Sales, Sale Detail and Payment integrity check.
-- Run with psql as a database owner after the Sprint 4 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/sales_integrity.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- A deleted sale has no active lines or payments (S4-DBA-05).
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.sales s WHERE s.is_deleted AND (EXISTS (SELECT 1 FROM public.salesdetail d WHERE d.transno = s.transno AND NOT d.is_deleted) OR EXISTS (SELECT 1 FROM public.payment p WHERE p.transno = s.transno AND NOT p.is_deleted))) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% deleted sales still have active lines or payments', findings;
    END IF;

    -- Active lines have a positive quantity and a non-negative recorded unit price.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM public.salesdetail WHERE NOT is_deleted AND (quantity IS NULL OR quantity <= 0 OR unitprice < 0)) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% active sale lines have an invalid quantity or unit price', findings;
    END IF;

    -- Active payments are positive.
    SELECT count(*) INTO findings FROM public.payment WHERE NOT is_deleted AND (amount IS NULL OR amount <= 0);
    IF findings > 0 THEN
        RAISE EXCEPTION '% active payments are not positive', findings;
    END IF;

    -- A payment recorded through the app is never dated before its sale (S4-DEV-03).
    -- Rows loaded by the system (HopeDB sample data) are reported, not failed: the
    -- sample data has payments dated before their sale, which must not be altered.
    SELECT count(*) INTO findings
      FROM public.payment p JOIN public.sales s ON s.transno = p.transno
     WHERE NOT p.is_deleted AND p.paydate < s.salesdate AND p.stamp !~ '^\S+ system';
    IF findings > 0 THEN
        RAISE EXCEPTION '% payments recorded through the app are dated before their sale', findings;
    END IF;
    SELECT count(*) INTO findings
      FROM public.payment p JOIN public.sales s ON s.transno = p.transno
     WHERE NOT p.is_deleted AND p.paydate < s.salesdate;
    IF findings > 0 THEN
        RAISE NOTICE '% sample-data payments are dated before their sale (left unchanged)', findings;
    END IF;

    -- Sales Stamps use the guide format, and active rows never show DELETED.
    SELECT count(*) INTO findings FROM (SELECT 1 FROM (SELECT is_deleted, stamp FROM public.sales UNION ALL SELECT is_deleted, stamp FROM public.salesdetail UNION ALL SELECT is_deleted, stamp FROM public.payment) AS s WHERE stamp IS NULL OR stamp !~ '^(CREATED|EDITED|DELETED|RESTORED) \S+ [0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{1,2}:[0-9]{2} (AM|PM)$' OR (NOT is_deleted AND stamp LIKE 'DELETED %')) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% Sales rows have a missing, malformed or contradicting Stamp', findings;
    END IF;

END;
$check$;

ROLLBACK;
