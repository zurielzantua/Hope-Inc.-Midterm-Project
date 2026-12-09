-- S2-DBA-09: read-only Stamp format check.
-- Run with psql as a database owner after the Sprint 2 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/checks/stamp_format.sql
-- Any finding exits nonzero. Nothing is written; the transaction is read-only.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    findings bigint;
BEGIN
    -- Every Customer, Product and Price History row has a Stamp in the guide format.
    SELECT count(*) INTO findings FROM (SELECT stamp FROM public.customer UNION ALL SELECT stamp FROM public.product UNION ALL SELECT stamp FROM public.pricehist) AS s WHERE stamp IS NULL OR stamp !~ '^(CREATED|EDITED|DELETED|RESTORED) \S+ [0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{1,2}:[0-9]{2} (AM|PM)$';
    IF findings > 0 THEN
        RAISE EXCEPTION '% Customer, Product or Price History rows have a missing or malformed Stamp', findings;
    END IF;

    -- An active row's Stamp never says DELETED. (Seed scripts may insert a row already
    -- deleted, so a deleted row can still show its CREATED Stamp.)
    SELECT count(*) INTO findings FROM (SELECT 1 FROM (SELECT is_deleted, stamp FROM public.customer UNION ALL SELECT is_deleted, stamp FROM public.product UNION ALL SELECT is_deleted, stamp FROM public.pricehist) AS s WHERE (NOT is_deleted AND stamp LIKE 'DELETED %')) AS f;
    IF findings > 0 THEN
        RAISE EXCEPTION '% active rows have a DELETED Stamp', findings;
    END IF;

END;
$check$;

ROLLBACK;
