-- After the Sprint 4 migrations, run with psql as a database owner.
-- A mismatch exits nonzero. This check only reads committed data.
\set ON_ERROR_STOP on
BEGIN READ ONLY;

DO $check$
DECLARE
    mismatch_count bigint;
BEGIN
    WITH line_totals AS (
        SELECT transno,
               count(*) FILTER (WHERE unitprice IS NULL) AS unpriced,
               sum(round(quantity * unitprice, 2)) AS total
        FROM public.salesdetail
        WHERE NOT is_deleted
        GROUP BY transno
    ),
    receipts AS (
        SELECT transno, sum(amount) AS total
        FROM public.payment
        WHERE NOT is_deleted
        GROUP BY transno
    ),
    expected AS (
        SELECT s.transno, s.custno,
               CASE WHEN lines.unpriced > 0 THEN NULL ELSE coalesce(lines.total, 0) END AS sales_total,
               coalesce(receipts.total, 0) AS payments_total
        FROM public.sales AS s
        LEFT JOIN line_totals AS lines ON lines.transno = s.transno
        LEFT JOIN receipts ON receipts.transno = s.transno
        WHERE NOT s.is_deleted
    )
    SELECT count(*) INTO mismatch_count
    FROM expected
    FULL JOIN public.sales_payment_balance AS actual USING (transno)
    WHERE expected.transno IS NULL OR actual.transno IS NULL
        OR actual.custno IS DISTINCT FROM expected.custno
        OR actual.sales_total::numeric IS DISTINCT FROM expected.sales_total
        OR actual.payments_total::numeric IS DISTINCT FROM expected.payments_total
        OR actual.balance::numeric IS DISTINCT FROM expected.sales_total - expected.payments_total;

    IF mismatch_count > 0 THEN
        RAISE EXCEPTION '% sales have missing, unexpected, or inconsistent payment balances', mismatch_count;
    END IF;
END;
$check$;

ROLLBACK;
