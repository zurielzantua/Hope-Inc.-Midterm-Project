-- S4-DBA-05 regression checks for the deleted-Sale demo fixture in supabase/seed.sql
-- (guide §3.6 / Figure 23: a deleted Sale shows a $0.00 Total).
-- Run after migrations and supabase/seed.sql on a disposable database:
--   psql "$HOPE_ISOLATED_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s4_dba_05_deleted_sale_demo_seed.sql
-- The restore check runs inside a transaction that is rolled back.

\set ON_ERROR_STOP on

BEGIN;
SET LOCAL ROLE service_role;

DO $test$
DECLARE
    v_stamp_re constant text := '^DELETED system [0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{1,2}:[0-9]{2} (AM|PM)$';
    v_total text;
    v_unpriced integer;
    v_next bigint;
BEGIN
    -- The Sale and every child row are soft-deleted, never removed.
    IF NOT EXISTS (
        SELECT 1 FROM public.sales
         WHERE transno = 'TR000125' AND is_deleted
           AND salesdate = DATE '2024-08-01' AND custno = 'D5C01' AND empno = '00005'
    ) THEN
        RAISE EXCEPTION 'deleted demo Sale TR000125 is missing or not soft-deleted';
    END IF;

    IF (SELECT count(*) FROM public.salesdetail WHERE transno = 'TR000125') <> 2
       OR EXISTS (SELECT 1 FROM public.salesdetail WHERE transno = 'TR000125' AND NOT is_deleted)
       OR (SELECT count(*) FROM public.payment WHERE transno = 'TR000125') <> 1
       OR EXISTS (SELECT 1 FROM public.payment WHERE transno = 'TR000125' AND NOT is_deleted) THEN
        RAISE EXCEPTION 'deleted demo Sale must keep only soft-deleted Details and Payments';
    END IF;

    -- Guide §2.3 stamp on the header and on every child row.
    IF EXISTS (SELECT 1 FROM public.sales WHERE transno = 'TR000125' AND stamp !~ v_stamp_re)
       OR EXISTS (SELECT 1 FROM public.salesdetail WHERE transno = 'TR000125' AND stamp !~ v_stamp_re)
       OR EXISTS (SELECT 1 FROM public.payment WHERE transno = 'TR000125' AND stamp !~ v_stamp_re) THEN
        RAISE EXCEPTION 'deleted demo Sale rows must carry a "DELETED system YYYY-MM-DD H:MI AM" stamp';
    END IF;

    -- Hidden from every active view that exists on this database.
    IF EXISTS (SELECT 1 FROM public.sales_active WHERE transno = 'TR000125')
       OR EXISTS (SELECT 1 FROM public.salesdetail_active WHERE transno = 'TR000125')
       OR EXISTS (SELECT 1 FROM public.payment_active WHERE transno = 'TR000125') THEN
        RAISE EXCEPTION 'deleted demo Sale leaks into the active views';
    END IF;

    IF to_regclass('public.v_saleline') IS NOT NULL THEN
        EXECUTE 'SELECT count(*)::integer FROM public.v_saleline WHERE transno = $1'
           INTO v_unpriced USING 'TR000125';
        IF v_unpriced <> 0 THEN
            RAISE EXCEPTION 'deleted demo Sale lines appear in v_saleline';
        END IF;
    END IF;

    IF to_regclass('public.sales_payment_balance') IS NOT NULL THEN
        EXECUTE 'SELECT count(*)::integer FROM public.sales_payment_balance WHERE transno = $1'
           INTO v_unpriced USING 'TR000125';
        IF v_unpriced <> 0 THEN
            RAISE EXCEPTION 'deleted demo Sale appears in sales_payment_balance';
        END IF;
    END IF;

    -- S4-DBA-01: the deleted Sale totals 0.00 with no unpriced lines.
    IF to_regclass('public.sales_totals') IS NOT NULL THEN
        EXECUTE 'SELECT total_amount, unpriced_line_count FROM public.sales_totals WHERE transno = $1'
           INTO v_total, v_unpriced USING 'TR000125';
        IF v_total IS DISTINCT FROM '0.00' OR v_unpriced IS DISTINCT FROM 0 THEN
            RAISE EXCEPTION 'deleted demo Sale total must be 0.00, got % (% unpriced)', v_total, v_unpriced;
        END IF;
    END IF;

    -- S4-DEV-01: the next generated number must not collide with the demo Sale.
    IF to_regclass('public.sales_transno_seq') IS NOT NULL THEN
        EXECUTE 'SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM public.sales_transno_seq'
           INTO v_next;
        IF v_next <= 125 THEN
            RAISE EXCEPTION 'sales_transno_seq would reissue the demo Sale number (next %)', v_next;
        END IF;
    END IF;
END;
$test$;

-- Restore follows the delete rules in reverse: header first, then children.
UPDATE public.sales SET is_deleted = false WHERE transno = 'TR000125';
UPDATE public.salesdetail SET is_deleted = false WHERE transno = 'TR000125';
UPDATE public.payment SET is_deleted = false WHERE transno = 'TR000125';

DO $test$
DECLARE
    v_total text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.sales_active WHERE transno = 'TR000125')
       OR (SELECT count(*) FROM public.salesdetail_active WHERE transno = 'TR000125') <> 2
       OR (SELECT count(*) FROM public.payment_active WHERE transno = 'TR000125') <> 1 THEN
        RAISE EXCEPTION 'restored demo Sale is not visible with its lines and payment';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.sales WHERE transno = 'TR000125' AND stamp LIKE 'RESTORE%') THEN
        RAISE EXCEPTION 'restoring the demo Sale must write a RESTORE stamp';
    END IF;

    -- 2 x 12.50 + 1 x 7.99 from the seeded price history.
    IF to_regclass('public.sales_totals') IS NOT NULL THEN
        EXECUTE 'SELECT total_amount FROM public.sales_totals WHERE transno = $1'
           INTO v_total USING 'TR000125';
        IF v_total IS DISTINCT FROM '32.99' THEN
            RAISE EXCEPTION 'restored demo Sale total must be 32.99, got %', v_total;
        END IF;
    END IF;
END;
$test$;

ROLLBACK;
