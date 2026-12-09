-- S4-DBA-02: exact transaction and Customer balances from Sales and active Payments.
-- Apply after S4-DBA-01 creates public.sales_totals.

DO $preflight$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.payment
         WHERE amount IS NULL OR amount <= 0
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514',
            MESSAGE = 's4_dba_02_preflight_invalid_payment_amount';
    END IF;
END;
$preflight$;

ALTER TABLE public.payment
    ALTER COLUMN amount SET NOT NULL;
ALTER TABLE public.payment
    ADD CONSTRAINT payment_amount_positive_ck CHECK (amount > 0);

CREATE VIEW public.sales_payment_balance
WITH (security_invoker = true)
AS
SELECT s.transno,
       s.custno,
       totals.total_amount AS sales_total,
       COALESCE(sum(p.amount), 0.00::numeric)::text AS payments_total,
       CASE
           WHEN totals.total_amount IS NULL THEN NULL::text
           ELSE (totals.total_amount::numeric - COALESCE(sum(p.amount), 0.00::numeric))::text
       END AS balance
  FROM public.sales_active AS s
  JOIN public.sales_totals AS totals ON totals.transno = s.transno
  LEFT JOIN public.payment_active AS p ON p.transno = s.transno
 GROUP BY s.transno, s.custno, totals.total_amount;

CREATE VIEW public.customer_payment_balance
WITH (security_invoker = true)
AS
SELECT c.custno,
       CASE
           WHEN count(b.transno) FILTER (WHERE b.sales_total IS NULL) > 0 THEN NULL::text
           ELSE COALESCE(sum(b.sales_total::numeric), 0.00::numeric)::text
       END AS sales_total,
       COALESCE(sum(b.payments_total::numeric), 0.00::numeric)::text AS payments_total,
       CASE
           WHEN count(b.transno) FILTER (WHERE b.sales_total IS NULL) > 0 THEN NULL::text
           ELSE (COALESCE(sum(b.sales_total::numeric), 0.00::numeric) -
                 COALESCE(sum(b.payments_total::numeric), 0.00::numeric))::text
       END AS balance
  FROM public.customer_active AS c
  LEFT JOIN public.sales_payment_balance AS b ON b.custno = c.custno
 GROUP BY c.custno;

REVOKE ALL ON TABLE public.sales_payment_balance, public.customer_payment_balance
    FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.sales_payment_balance, public.customer_payment_balance
    TO service_role;

COMMENT ON VIEW public.sales_payment_balance IS
    'One row per active Sale. Sales totals come from S4-DBA-01, active receipts are summed, and an unpriced Sale has NULL total and balance.';
COMMENT ON VIEW public.customer_payment_balance IS
    'One row per active Customer. Aggregates active Sales and receipts; any unpriced active Sale makes the Customer sales total and balance NULL.';
