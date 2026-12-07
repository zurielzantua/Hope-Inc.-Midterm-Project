-- S4-DBA-02 regression test. Run after S4-DBA-01 in a disposable database.
-- Synthetic rows, audit entries, and the state change below are rolled back.
\set ON_ERROR_STOP on

SELECT 'C' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS priced_customer,
       'Z' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS zero_customer,
       'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_employee,
       'P' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS priced_product,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS sale_one,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS sale_two,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS empty_sale,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS receipt_one,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS receipt_two,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS receipt_three,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS null_receipt,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS zero_receipt,
       'U' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS legacy_unpriced_customer,
       'Q' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS unpriced_product,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS legacy_unpriced_sale,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS unpriced_receipt
\gset

BEGIN;
SELECT pg_catalog.set_config('hope.s4_dba_02.priced_customer', :'priced_customer', true),
       pg_catalog.set_config('hope.s4_dba_02.zero_customer', :'zero_customer', true),
       pg_catalog.set_config('hope.s4_dba_02.legacy_unpriced_sale', :'legacy_unpriced_sale', true),
       pg_catalog.set_config('hope.s4_dba_02.legacy_unpriced_customer', :'legacy_unpriced_customer', true),
       pg_catalog.set_config('hope.s4_dba_02.employee', :'test_employee', true),
       pg_catalog.set_config('hope.s4_dba_02.priced_product', :'priced_product', true),
       pg_catalog.set_config('hope.s4_dba_02.sale_one', :'sale_one', true),
       pg_catalog.set_config('hope.s4_dba_02.sale_two', :'sale_two', true),
       pg_catalog.set_config('hope.s4_dba_02.empty_sale', :'empty_sale', true),
       pg_catalog.set_config('hope.s4_dba_02.receipt_one', :'receipt_one', true),
       pg_catalog.set_config('hope.s4_dba_02.receipt_two', :'receipt_two', true),
       pg_catalog.set_config('hope.s4_dba_02.receipt_three', :'receipt_three', true),
       pg_catalog.set_config('hope.s4_dba_02.null_receipt', :'null_receipt', true),
       pg_catalog.set_config('hope.s4_dba_02.zero_receipt', :'zero_receipt', true);

INSERT INTO public.customer (custno, custname, address, payterm)
VALUES
    (:'priced_customer', 'DBA02 Priced', 'Test address', '30D'),
    (:'zero_customer', 'DBA02 No Sales', 'Test address', '30D');
INSERT INTO public.employee (empno, firstname, lastname, gender, hiredate)
VALUES (:'test_employee', 'Balance', 'Fixture', 'F', DATE '2020-01-01');
INSERT INTO public.product (prodcode, description, unit)
VALUES (:'priced_product', 'S4 DBA 02 Priced Product', 'ea');
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (DATE '2025-01-01', :'priced_product', 12.50);
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES
    (:'sale_one', DATE '2025-01-20', :'priced_customer', :'test_employee'),
    (:'sale_two', DATE '2025-01-21', :'priced_customer', :'test_employee'),
    (:'empty_sale', DATE '2025-01-23', :'priced_customer', :'test_employee');
INSERT INTO public.salesdetail (transno, prodcode, quantity)
VALUES
    (:'sale_one', :'priced_product', 1.25),
    (:'sale_two', :'priced_product', 2.00);
INSERT INTO public.payment (orno, paydate, amount, transno, is_deleted)
VALUES
    (:'receipt_one', DATE '2025-01-20', 10.25, :'sale_one', FALSE),
    (:'receipt_two', DATE '2025-01-21', 4.00, :'sale_one', FALSE),
    (:'receipt_three', DATE '2025-01-22', 5.00, :'sale_two', FALSE);
UPDATE public.sales SET is_deleted = TRUE WHERE transno = :'empty_sale';

-- Synthetic legacy unpriced Sale. Once S4-DBA-01 restores the NB0005 price,
-- the HopeDB data has no unpriced Sale left, so the test builds its own: a
-- Product with no Price History and a Sale Detail whose unit-price snapshot
-- is NULL, as the pre-snapshot legacy rows had. The snapshot trigger rejects
-- unpriced inserts, so it is disabled for this one insert only. The ALTERs
-- are rolled back with the rest of the test.
INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'legacy_unpriced_customer', 'DBA02 Unpriced', 'Test address', '30D');
INSERT INTO public.product (prodcode, description, unit)
VALUES (:'unpriced_product', 'S4 DBA 02 Unpriced Product', 'ea');
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'legacy_unpriced_sale', DATE '2025-01-22', :'legacy_unpriced_customer', :'test_employee');
ALTER TABLE public.salesdetail DISABLE TRIGGER salesdetail_biu_snapshot_unitprice;
INSERT INTO public.salesdetail (transno, prodcode, quantity, unitprice)
VALUES (:'legacy_unpriced_sale', :'unpriced_product', 3.00, NULL);
ALTER TABLE public.salesdetail ENABLE TRIGGER salesdetail_biu_snapshot_unitprice;
INSERT INTO public.payment (orno, paydate, amount, transno, is_deleted)
VALUES (:'unpriced_receipt', DATE '2025-01-22', 7.00, :'legacy_unpriced_sale', FALSE);

DO $test$
BEGIN
    IF (SELECT t.total_amount
          FROM public.sales_totals AS t
         WHERE t.transno = current_setting('hope.s4_dba_02.legacy_unpriced_sale')) IS NOT NULL THEN
        RAISE EXCEPTION 'Synthetic unpriced Sale fixture must have a NULL total';
    END IF;
END;
$test$;

DO $test$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
         WHERE oid = 'public.sales_payment_balance'::regclass
           AND reloptions @> ARRAY['security_invoker=true']
    ) OR NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
         WHERE oid = 'public.customer_payment_balance'::regclass
           AND reloptions @> ARRAY['security_invoker=true']
    ) THEN
        RAISE EXCEPTION 'Payment balance views must use invoker security';
    END IF;
    IF NOT has_table_privilege('service_role', 'public.sales_payment_balance', 'SELECT')
       OR NOT has_table_privilege('service_role', 'public.customer_payment_balance', 'SELECT')
       OR has_table_privilege('authenticated', 'public.sales_payment_balance', 'SELECT')
       OR has_table_privilege('anon', 'public.sales_payment_balance', 'SELECT')
       OR has_table_privilege('authenticated', 'public.customer_payment_balance', 'SELECT')
       OR has_table_privilege('anon', 'public.customer_payment_balance', 'SELECT') THEN
        RAISE EXCEPTION 'Payment balance views have unexpected Data API grants';
    END IF;
    IF (SELECT is_nullable FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'payment' AND column_name = 'amount') <> 'NO'
       OR NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_constraint
            WHERE conrelid = 'public.payment'::regclass
              AND conname = 'payment_amount_positive_ck' AND convalidated
       ) THEN
        RAISE EXCEPTION 'Payment amount must be required and positive';
    END IF;
END;
$test$;

DO $test$
DECLARE
    v_null_receipt text := current_setting('hope.s4_dba_02.null_receipt');
    v_zero_receipt text := current_setting('hope.s4_dba_02.zero_receipt');
    v_sale text := current_setting('hope.s4_dba_02.sale_one');
    v_column text;
    v_constraint text;
BEGIN
    BEGIN
        INSERT INTO public.payment (orno, paydate, amount, transno)
        VALUES (v_null_receipt, DATE '2025-01-24', NULL, v_sale);
        RAISE EXCEPTION 'NULL Payment amount was accepted';
    EXCEPTION WHEN not_null_violation THEN
        GET STACKED DIAGNOSTICS v_column = COLUMN_NAME;
        IF v_column <> 'amount' THEN RAISE; END IF;
    END;
    BEGIN
        INSERT INTO public.payment (orno, paydate, amount, transno)
        VALUES (v_zero_receipt, DATE '2025-01-24', 0, v_sale);
        RAISE EXCEPTION 'zero Payment amount was accepted';
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
        IF v_constraint <> 'payment_amount_positive_ck' THEN RAISE; END IF;
    END;
END;
$test$;

SET LOCAL ROLE service_role;
DO $test$
DECLARE
    v_priced_customer text := current_setting('hope.s4_dba_02.priced_customer');
    v_zero_customer text := current_setting('hope.s4_dba_02.zero_customer');
    v_legacy_unpriced_sale text := current_setting('hope.s4_dba_02.legacy_unpriced_sale');
    v_legacy_unpriced_customer text := current_setting('hope.s4_dba_02.legacy_unpriced_customer');
    v_sale_one text := current_setting('hope.s4_dba_02.sale_one');
    v_sale_two text := current_setting('hope.s4_dba_02.sale_two');
    v_empty_sale text := current_setting('hope.s4_dba_02.empty_sale');
    v_receipt_two text := current_setting('hope.s4_dba_02.receipt_two');
    v_sales text;
    v_payments text;
    v_balance text;
BEGIN
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.sales_payment_balance WHERE transno = v_sale_one;
    IF v_sales IS DISTINCT FROM '15.63' OR v_payments IS DISTINCT FROM '14.25' OR v_balance IS DISTINCT FROM '1.38' THEN
        RAISE EXCEPTION 'Sale one balance is wrong: sales %, payments %, balance %', v_sales, v_payments, v_balance;
    END IF;
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.sales_payment_balance WHERE transno = v_sale_two;
    IF v_sales IS DISTINCT FROM '25.00' OR v_payments IS DISTINCT FROM '5.00' OR v_balance IS DISTINCT FROM '20.00' THEN
        RAISE EXCEPTION 'Sale two balance is wrong: sales %, payments %, balance %', v_sales, v_payments, v_balance;
    END IF;
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.sales_payment_balance WHERE transno = v_legacy_unpriced_sale;
    IF v_sales IS NOT NULL OR v_balance IS NOT NULL OR v_payments IS DISTINCT FROM '7.00' THEN
        RAISE EXCEPTION 'Legacy Sale without an effective price must keep NULL total/balance';
    END IF;
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.sales_payment_balance WHERE transno = v_empty_sale;
    IF FOUND THEN RAISE EXCEPTION 'Inactive Sales must not appear in the active balance view'; END IF;

    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.customer_payment_balance WHERE custno = v_priced_customer;
    IF v_sales IS DISTINCT FROM '40.63' OR v_payments IS DISTINCT FROM '19.25' OR v_balance IS DISTINCT FROM '21.38' THEN
        RAISE EXCEPTION 'Priced Customer balance is wrong: sales %, payments %, balance %', v_sales, v_payments, v_balance;
    END IF;
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.customer_payment_balance WHERE custno = v_zero_customer;
    IF v_sales IS DISTINCT FROM '0.00' OR v_payments IS DISTINCT FROM '0.00' OR v_balance IS DISTINCT FROM '0.00' THEN
        RAISE EXCEPTION 'Customer with no Sales must report zero totals';
    END IF;

    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.customer_payment_balance WHERE custno = v_legacy_unpriced_customer;
    IF v_sales IS NOT NULL OR v_balance IS NOT NULL OR v_payments IS DISTINCT FROM '7.00' THEN
        RAISE EXCEPTION 'Customer with a legacy unpriced Sale must keep NULL sales total/balance';
    END IF;

    UPDATE public.payment SET is_deleted = TRUE WHERE orno = v_receipt_two;
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.sales_payment_balance WHERE transno = v_sale_one;
    IF v_payments IS DISTINCT FROM '10.25' OR v_balance IS DISTINCT FROM '5.38' THEN
        RAISE EXCEPTION 'Inactive receipt was included in Sale balance';
    END IF;
    SELECT sales_total, payments_total, balance INTO v_sales, v_payments, v_balance
      FROM public.customer_payment_balance WHERE custno = v_priced_customer;
    IF v_payments IS DISTINCT FROM '15.25' OR v_balance IS DISTINCT FROM '25.38' THEN
        RAISE EXCEPTION 'Inactive receipt was included in Customer balance';
    END IF;
END;
$test$;

ROLLBACK;
