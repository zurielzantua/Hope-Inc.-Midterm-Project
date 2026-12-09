-- S4-DBA-03 regression test. Run after S4-DBA-01/02 in a disposable database.
-- Synthetic rows and audit entries are rolled back.
\set ON_ERROR_STOP on

-- Place fixtures after every existing Sale so assertions also work on populated test databases.
SELECT COALESCE(max(salesdate) + 1, DATE '2025-01-01') AS report_from
  FROM public.sales;
\gset

SELECT 'C' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS customer_one,
       'D' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS customer_two,
       'F' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS customer_empty,
       'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_employee,
       'P' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS product_one,
       'Q' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS product_two,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS sale_one,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS sale_two,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS sale_three,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS sale_empty
\gset

BEGIN;
SELECT pg_catalog.set_config('hope.s4_dba_03.customer_one', :'customer_one', true),
       pg_catalog.set_config('hope.s4_dba_03.customer_two', :'customer_two', true),
       pg_catalog.set_config('hope.s4_dba_03.customer_empty', :'customer_empty', true),
       pg_catalog.set_config('hope.s4_dba_03.sale_empty', :'sale_empty', true),
       pg_catalog.set_config('hope.s4_dba_03.employee', :'test_employee', true),
       pg_catalog.set_config('hope.s4_dba_03.product_one', :'product_one', true),
       pg_catalog.set_config('hope.s4_dba_03.product_two', :'product_two', true),
       pg_catalog.set_config('hope.s4_dba_03.sale_one', :'sale_one', true),
       pg_catalog.set_config('hope.s4_dba_03.sale_two', :'sale_two', true),
       pg_catalog.set_config('hope.s4_dba_03.sale_three', :'sale_three', true),
       pg_catalog.set_config('hope.s4_dba_03.report_from', :'report_from', true),
       pg_catalog.set_config('hope.s4_dba_03.report_to', (:'report_from'::date + 31)::text, true);

INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'customer_one', 'Top Report One', 'Test', '30D'), (:'customer_two', 'Top Report Two', 'Test', '30D'),
       (:'customer_empty', 'Top Report Empty', 'Test', '30D');
INSERT INTO public.employee (empno, firstname, lastname, gender, hiredate)
VALUES (:'test_employee', 'Report', 'Fixture', 'F', DATE '2020-01-01');
INSERT INTO public.product (prodcode, description, unit)
VALUES
    (:'product_one', 'Ranked Product A', 'ea'),
    (:'product_two', 'Ranked Product B', 'ea');
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (:'report_from'::date, :'product_one', 12.50), (:'report_from'::date, :'product_two', 10.00);
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES
    (:'sale_one', :'report_from'::date, :'customer_one', :'test_employee'),
    (:'sale_two', (:'report_from'::date + 1), :'customer_one', :'test_employee'),
    (:'sale_three', (:'report_from'::date + 2), :'customer_two', :'test_employee'),
    (:'sale_empty', (:'report_from'::date + 3), :'customer_empty', :'test_employee');
INSERT INTO public.salesdetail (transno, prodcode, quantity)
VALUES
    (:'sale_one', :'product_one', 1.25),
    (:'sale_two', :'product_one', 2.00),
    (:'sale_three', :'product_two', 1.00),
    (:'sale_empty', :'product_two', 4.00);
-- Every line of sale_empty is soft-deleted: the Sale stays active at 0.00.
UPDATE public.salesdetail SET is_deleted = true WHERE transno = :'sale_empty';

DO $test$
BEGIN
    IF NOT has_function_privilege('service_role', 'public.report_top_customers(date,date,integer)', 'EXECUTE')
       OR NOT has_function_privilege('service_role', 'public.report_top_products(date,date,integer)', 'EXECUTE')
       OR NOT has_function_privilege('service_role', 'public.report_top_sales(date,date,integer)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.report_top_customers(date,date,integer)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.report_top_customers(date,date,integer)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.report_top_products(date,date,integer)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.report_top_products(date,date,integer)', 'EXECUTE')
       OR has_function_privilege('authenticated', 'public.report_top_sales(date,date,integer)', 'EXECUTE')
       OR has_function_privilege('anon', 'public.report_top_sales(date,date,integer)', 'EXECUTE') THEN
        RAISE EXCEPTION 'Report RPC grants do not follow the service-role contract';
    END IF;
    IF EXISTS (
        SELECT 1 FROM pg_catalog.pg_proc
         WHERE oid IN (
             'public.report_top_customers(date,date,integer)'::regprocedure,
             'public.report_top_products(date,date,integer)'::regprocedure,
             'public.report_top_sales(date,date,integer)'::regprocedure
         ) AND (prosecdef OR provolatile <> 's' OR NOT proconfig @> ARRAY['search_path=""'])
    ) THEN
        RAISE EXCEPTION 'Report functions must be stable SECURITY INVOKER queries';
    END IF;
END;
$test$;

SET LOCAL ROLE service_role;
DO $test$
DECLARE
    v_customer text := current_setting('hope.s4_dba_03.customer_one');
    v_product text := current_setting('hope.s4_dba_03.product_one');
    v_sale text := current_setting('hope.s4_dba_03.sale_two');
    v_from date := current_setting('hope.s4_dba_03.report_from')::date;
    v_to date := current_setting('hope.s4_dba_03.report_to')::date;
    v_code text;
    v_total text;
    v_quantity text;
    v_employee text;
BEGIN
    SELECT custno, sales_total INTO v_code, v_total
      FROM public.report_top_customers(v_from, v_to, 1);
    IF v_code IS DISTINCT FROM v_customer OR v_total IS DISTINCT FROM '40.63' THEN
        RAISE EXCEPTION 'Top Customers date/ranking/complete-total mismatch: %, %', v_code, v_total;
    END IF;

    SELECT prodcode, total_quantity, sales_total INTO v_code, v_quantity, v_total
      FROM public.report_top_products(v_from, v_to, 1);
    IF v_code IS DISTINCT FROM v_product OR v_quantity IS DISTINCT FROM '3.25' OR v_total IS DISTINCT FROM '40.63' THEN
        RAISE EXCEPTION 'Top Products quantity/amount mismatch: %, %, %', v_code, v_quantity, v_total;
    END IF;

    SELECT transno, sales_total, employee_name INTO v_code, v_total, v_employee
      FROM public.report_top_sales(v_from, v_to, 1);
    IF v_code IS DISTINCT FROM v_sale OR v_total IS DISTINCT FROM '25.00'
       OR v_employee IS DISTINCT FROM 'Report Fixture' THEN
        RAISE EXCEPTION 'Top Sales ranking/employee mismatch: %, %, %', v_code, v_total, v_employee;
    END IF;

    IF (SELECT count(*) FROM public.report_top_sales(v_to + 1, v_to + 31, 10)) <> 0
       OR (SELECT count(*) FROM public.report_top_sales(v_from, v_to, 101)) <> 0 THEN
        RAISE EXCEPTION 'Date window or Top N bound was not applied';
    END IF;
    IF (SELECT count(*) FROM public.report_top_customers(v_from, v_to, 100)) <> 2
       OR (SELECT count(*) FROM public.report_top_products(v_from, v_to, 100)) <> 2
       OR (SELECT count(*) FROM public.report_top_sales(v_from, v_to, 100)) <> 3 THEN
        RAISE EXCEPTION 'Top report row counts are incorrect';
    END IF;
    -- A Sale whose lines are all deleted (total 0.00) and a customer with
    -- nothing sold in the range are not listed.
    IF EXISTS (SELECT 1 FROM public.report_top_customers(v_from, v_to, 100)
                WHERE custno = current_setting('hope.s4_dba_03.customer_empty') OR sales_total::numeric <= 0)
       OR EXISTS (SELECT 1 FROM public.report_top_sales(v_from, v_to, 100)
                   WHERE transno = current_setting('hope.s4_dba_03.sale_empty') OR sales_total::numeric <= 0)
       OR EXISTS (SELECT 1 FROM public.report_top_products(v_from, v_to, 100) WHERE sales_total::numeric <= 0) THEN
        RAISE EXCEPTION 'Top reports listed a customer, sale or product at 0.00';
    END IF;
    -- Guide §3.7 TRY IT: the three reports agree.
    IF (SELECT sum(sales_total::numeric) FROM public.report_top_customers(v_from, v_to, 100))
           IS DISTINCT FROM (SELECT sum(sales_total::numeric) FROM public.report_top_products(v_from, v_to, 100))
       OR (SELECT sum(sales_total::numeric) FROM public.report_top_customers(v_from, v_to, 100))
           IS DISTINCT FROM (SELECT sum(sales_total::numeric) FROM public.report_top_sales(v_from, v_to, 100)) THEN
        RAISE EXCEPTION 'Top Customers, Top Products and Top Sales totals disagree';
    END IF;
    -- S4-DBA-01 (20261207100000) restores the HopeDB price row
    -- 2011-02-01 NB0005 1184.72, so the legacy NB0005 Sales are priced and
    -- must now appear in the Top reports (previously 26 NULL rows were omitted).
    IF NOT EXISTS (
        SELECT 1 FROM public.report_top_sales(DATE '2011-02-01', DATE '2011-02-01', 100)
         WHERE transno = 'TR000075'
    ) OR NOT EXISTS (
        SELECT 1 FROM public.report_top_products(DATE '2011-02-01', DATE '2011-02-01', 100)
         WHERE prodcode = 'NB0005'
    ) THEN
        RAISE EXCEPTION 'Legacy NB0005 Sales must appear in Top reports after the price row restore';
    END IF;
END;
$test$;

ROLLBACK;
