-- S4-DBA-01 regression test. Run after all migrations in a disposable database.
-- Synthetic rows and audit entries are rolled back.
\set ON_ERROR_STOP on

SELECT 'C' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_customer,
       'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_employee,
       'P' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS priced_product,
       'Q' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS unpriced_product,
       'T' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS priced_sale,
       'U' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS unpriced_sale,
       'V' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS empty_sale,
       'W' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS inactive_sale
\gset

BEGIN;
SELECT pg_catalog.set_config('hope.s4_dba_01.customer', :'test_customer', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.employee', :'test_employee', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.priced_product', :'priced_product', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.unpriced_product', :'unpriced_product', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.priced_sale', :'priced_sale', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.unpriced_sale', :'unpriced_sale', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.empty_sale', :'empty_sale', true);
SELECT pg_catalog.set_config('hope.s4_dba_01.inactive_sale', :'inactive_sale', true);

INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'test_customer', 'S4 DBA 01 Test', 'Test address', '30D');
INSERT INTO public.employee (empno, firstname, lastname, gender, hiredate)
VALUES (:'test_employee', 'Sales', 'Fixture', 'F', DATE '2020-01-01');
INSERT INTO public.product (prodcode, description, unit)
VALUES
    (:'priced_product', 'Priced S4 Fixture', 'ea'),
    (:'unpriced_product', 'Unpriced S4 Fixture', 'ea');

INSERT INTO public.pricehist (effdate, prodcode, unitprice, is_deleted)
VALUES
    (DATE '2024-01-01', :'priced_product', 10.00, FALSE),
    (DATE '2025-01-01', :'priced_product', 12.50, FALSE),
    (DATE '2025-02-01', :'priced_product', 18.00, TRUE),
    (DATE '2025-04-01', :'priced_product', 19.99, FALSE);

INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES
    (:'priced_sale', DATE '2025-03-01', :'test_customer', :'test_employee'),
    (:'unpriced_sale', DATE '2025-03-01', :'test_customer', :'test_employee'),
    (:'empty_sale', DATE '2025-03-01', :'test_customer', :'test_employee'),
    (:'inactive_sale', DATE '2025-03-01', :'test_customer', :'test_employee');

SET LOCAL ROLE service_role;
INSERT INTO public.salesdetail (transno, prodcode, quantity)
VALUES (:'priced_sale', :'priced_product', 1.25);
RESET ROLE;

SET LOCAL ROLE service_role;
DO $snapshot_check$
DECLARE v_message text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.salesdetail
         WHERE transno = 'TR000001' AND prodcode = 'AK0002' AND unitprice = 8.37
    ) THEN
        RAISE EXCEPTION 'Existing priced Sale Detail was not backfilled from its effective historical price';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
         WHERE tgrelid = 'public.salesdetail'::regclass
           AND tgname = 'salesdetail_biu_snapshot_unitprice'
           AND NOT tgisinternal
    ) THEN
        RAISE EXCEPTION 'Sale Detail unit-price snapshot trigger is missing';
    END IF;

    BEGIN
        UPDATE public.salesdetail SET unitprice = 99.99
         WHERE transno = current_setting('hope.s4_dba_01.priced_sale')
           AND prodcode = current_setting('hope.s4_dba_01.priced_product');
        RAISE EXCEPTION 'a Sale Detail unit-price snapshot was editable';
    EXCEPTION WHEN SQLSTATE '23514' THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'sale_detail_unitprice_immutable' THEN RAISE; END IF;
    END;
END;
$snapshot_check$;

DO $test$
DECLARE v_message text;
BEGIN
    BEGIN
        INSERT INTO public.salesdetail (transno, prodcode, quantity)
        VALUES (current_setting('hope.s4_dba_01.unpriced_sale'),
                current_setting('hope.s4_dba_01.unpriced_product'), 1.00);
        RAISE EXCEPTION 'a new Sale Detail without an effective price was accepted';
    EXCEPTION WHEN SQLSTATE '23514' THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'sale_detail_price_not_available' THEN RAISE; END IF;
    END;
END;
$test$;
RESET ROLE;

-- A Price History correction must not rewrite the recorded Sale price.
UPDATE public.pricehist
   SET unitprice = 99.99
 WHERE prodcode = :'priced_product' AND effdate = DATE '2025-01-01';

UPDATE public.sales SET is_deleted = TRUE WHERE transno = :'inactive_sale';

DO $test$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
         WHERE oid = 'public.v_saleline'::regclass
           AND reloptions @> ARRAY['security_invoker=true']
    ) OR NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_class
         WHERE oid = 'public.sales_totals'::regclass
           AND reloptions @> ARRAY['security_invoker=true']
    ) THEN
        RAISE EXCEPTION 'Sales views must run with invoker security';
    END IF;
    IF NOT has_table_privilege('service_role', 'public.v_saleline', 'SELECT')
       OR NOT has_table_privilege('service_role', 'public.sales_totals', 'SELECT')
       OR has_table_privilege('authenticated', 'public.v_saleline', 'SELECT')
       OR has_table_privilege('anon', 'public.v_saleline', 'SELECT')
       OR has_table_privilege('authenticated', 'public.sales_totals', 'SELECT')
       OR has_table_privilege('anon', 'public.sales_totals', 'SELECT') THEN
        RAISE EXCEPTION 'Sales query views have unexpected Data API grants';
    END IF;
END;
$test$;

SET LOCAL ROLE service_role;
DO $test$
DECLARE
    v_sale text := pg_catalog.current_setting('hope.s4_dba_01.priced_sale');
    v_restored_sale text := 'TR000075'; -- legacy Sale whose NB0005 price row was restored (HopeDB_audit.sql.txt:1038)
    v_empty_sale text := pg_catalog.current_setting('hope.s4_dba_01.empty_sale');
    v_inactive_sale text := pg_catalog.current_setting('hope.s4_dba_01.inactive_sale');
    v_unit text;
    v_line text;
    v_total text;
    v_unpriced integer;
    v_expected_null integer;
    v_priced_null integer;
BEGIN
    SELECT unitprice, linetotal INTO v_unit, v_line
      FROM public.v_saleline WHERE transno = v_sale;
    IF v_unit IS DISTINCT FROM '12.50' OR v_line IS DISTINCT FROM '15.63' THEN
        RAISE EXCEPTION 'As-of price or rounded line amount is incorrect: unit %, line %', v_unit, v_line;
    END IF;
    SELECT total_amount, unpriced_line_count INTO v_total, v_unpriced
      FROM public.sales_totals WHERE transno = v_sale;
    IF v_total IS DISTINCT FROM '15.63' OR v_unpriced <> 0 THEN
        RAISE EXCEPTION 'Priced transaction total is incorrect: total %, unpriced %', v_total, v_unpriced;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.pricehist_active
         WHERE effdate = DATE '2011-02-01' AND prodcode = 'NB0005' AND unitprice = 1184.72
    ) THEN
        RAISE EXCEPTION 'HopeDB Price History row 2011-02-01 NB0005 1184.72 is missing';
    END IF;

    SELECT unitprice, linetotal INTO v_unit, v_line
      FROM public.v_saleline WHERE transno = v_restored_sale AND prodcode = 'NB0005';
    IF v_unit IS DISTINCT FROM '1184.72' OR v_line IS DISTINCT FROM '5923.60' THEN
        RAISE EXCEPTION 'Restored NB0005 line is not priced from 2011-02-01: unit %, line %', v_unit, v_line;
    END IF;
    SELECT total_amount, unpriced_line_count INTO v_total, v_unpriced
      FROM public.sales_totals WHERE transno = v_restored_sale;
    IF v_total IS NULL OR v_unpriced <> 0
       OR v_total::numeric <> (SELECT sum(linetotal::numeric) FROM public.v_saleline WHERE transno = v_restored_sale) THEN
        RAISE EXCEPTION 'Restored legacy transaction total is incorrect: total %, unpriced %', v_total, v_unpriced;
    END IF;

    -- Full legacy-NULL assertion. After restoring the HopeDB NB0005 price row
    -- the controlled fresh replay baseline has 0 NULL snapshot rows (it had 26,
    -- all NB0005, before 20261207100000). Compare the complete set so a priced
    -- row left NULL, or an unpriced row given an invented value, fails.
    SELECT count(*) INTO v_unpriced
      FROM public.salesdetail d
      JOIN public.sales s USING (transno)
     WHERE NOT d.is_deleted AND NOT s.is_deleted
       AND d.unitprice IS NULL;
    SELECT count(*) INTO v_expected_null
      FROM public.salesdetail d
      JOIN public.sales s USING (transno)
     WHERE NOT d.is_deleted AND NOT s.is_deleted
       AND NOT EXISTS (
           SELECT 1 FROM public.pricehist_active h
            WHERE h.prodcode = d.prodcode
              AND h.effdate <= s.salesdate
       );
    IF v_unpriced <> v_expected_null THEN
        RAISE EXCEPTION 'Legacy NULL snapshot count mismatch: actual %, expected %',
            v_unpriced, v_expected_null;
    END IF;
    IF v_unpriced <> 0 THEN
        RAISE EXCEPTION 'Expected 0 active NULL unit-price snapshots after the NB0005 restore, got %', v_unpriced;
    END IF;
    SELECT count(*) INTO v_priced_null
      FROM public.salesdetail d
      JOIN public.sales s USING (transno)
     WHERE NOT d.is_deleted AND NOT s.is_deleted
       AND d.unitprice IS NULL
       AND EXISTS (
           SELECT 1 FROM public.pricehist_active h
            WHERE h.prodcode = d.prodcode
              AND h.effdate <= s.salesdate
       );
    IF v_priced_null <> 0 THEN
        RAISE EXCEPTION '% priced legacy lines were left without a snapshot', v_priced_null;
    END IF;

    SELECT total_amount INTO v_total FROM public.sales_totals WHERE transno = v_empty_sale;
    IF v_total IS DISTINCT FROM '0.00' THEN RAISE EXCEPTION 'No-line transaction must total zero'; END IF;
    SELECT total_amount INTO v_total FROM public.sales_totals WHERE transno = v_inactive_sale;
    IF v_total IS DISTINCT FROM '0.00' THEN RAISE EXCEPTION 'Inactive transaction must total zero'; END IF;
END;
$test$;

ROLLBACK;
