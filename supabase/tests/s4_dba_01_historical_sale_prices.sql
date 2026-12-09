-- S4-DBA-01 regression test: product price changes never rewrite recorded Sale prices.
-- Instructor scenario: a mouse costs 100, then 200, then 300. Each new Sale records the
-- price in force when the line is added; reopening an older Sale still shows the price it
-- was sold at. Also checks that a client cannot set or change the recorded price and that
-- signed-in or anonymous Supabase API roles cannot change prices or Sale lines directly.
-- Run after all migrations in a disposable database. Everything is rolled back.
\set ON_ERROR_STOP on

SELECT 'C' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_customer,
       'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_employee,
       'M' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS mouse,
       'K' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS keyboard,
       'T' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS sale_one,
       'T' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS sale_two,
       'T' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS sale_three,
       'T' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 7)) AS sale_dated
\gset

BEGIN;
SELECT pg_catalog.set_config('hope.hist.mouse', :'mouse', true),
       pg_catalog.set_config('hope.hist.keyboard', :'keyboard', true),
       pg_catalog.set_config('hope.hist.sale_one', :'sale_one', true),
       pg_catalog.set_config('hope.hist.sale_two', :'sale_two', true),
       pg_catalog.set_config('hope.hist.sale_three', :'sale_three', true),
       pg_catalog.set_config('hope.hist.sale_dated', :'sale_dated', true)
\g /dev/null

INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'test_customer', 'Price Test Customer', 'Test address', '30D');
INSERT INTO public.employee (empno, firstname, lastname, gender, hiredate)
VALUES (:'test_employee', 'Price', 'Fixture', 'F', DATE '2020-01-01');
INSERT INTO public.product (prodcode, description, unit)
VALUES (:'mouse', 'Computer Mouse', 'ea'),
       (:'keyboard', 'Keyboard', 'ea');

-- Current price of the mouse: 100 (one Price History row in force today).
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (CURRENT_DATE, :'mouse', 100.00);
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'sale_one', CURRENT_DATE, :'test_customer', :'test_employee'),
       (:'sale_two', CURRENT_DATE, :'test_customer', :'test_employee'),
       (:'sale_three', CURRENT_DATE, :'test_customer', :'test_employee');

-- Lines are added the way the app adds them (server-side, service_role), without a price:
-- the database records the price itself.
SET LOCAL ROLE service_role;
INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES (:'sale_one', :'mouse', 2);
RESET ROLE;

-- The current price changes to 200 (the Price History row in force today is updated).
UPDATE public.pricehist SET unitprice = 200.00 WHERE effdate = CURRENT_DATE AND prodcode = :'mouse';
SET LOCAL ROLE service_role;
INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES (:'sale_two', :'mouse', 2);
RESET ROLE;

-- The current price changes to 300.
UPDATE public.pricehist SET unitprice = 300.00 WHERE effdate = CURRENT_DATE AND prodcode = :'mouse';
SET LOCAL ROLE service_role;
-- A manipulated client price (1.00) must be ignored: the database records the current price.
INSERT INTO public.salesdetail (transno, prodcode, quantity, unitprice) VALUES (:'sale_three', :'mouse', 2, 1.00);
RESET ROLE;

DO $scenario$
DECLARE
    v_mouse text := current_setting('hope.hist.mouse');
    v_current numeric;
    v_price numeric;
    v_total numeric;
    v_message text;
BEGIN
    SELECT h.unitprice INTO v_current
      FROM public.pricehist_active AS h
     WHERE h.prodcode = v_mouse AND h.effdate <= CURRENT_DATE
     ORDER BY h.effdate DESC LIMIT 1;
    IF v_current IS DISTINCT FROM 300.00 THEN
        RAISE EXCEPTION 'current mouse price should be 300.00, got %', v_current;
    END IF;

    -- Reopen each Sale: the recorded price and the line/sale totals use that price.
    SELECT unitprice::numeric INTO v_price FROM public.v_saleline
     WHERE transno = current_setting('hope.hist.sale_one') AND prodcode = v_mouse;
    IF v_price IS DISTINCT FROM 100.00 THEN RAISE EXCEPTION 'first Sale should still show 100.00, got %', v_price; END IF;
    SELECT unitprice::numeric INTO v_price FROM public.v_saleline
     WHERE transno = current_setting('hope.hist.sale_two') AND prodcode = v_mouse;
    IF v_price IS DISTINCT FROM 200.00 THEN RAISE EXCEPTION 'second Sale should still show 200.00, got %', v_price; END IF;
    SELECT unitprice::numeric INTO v_price FROM public.v_saleline
     WHERE transno = current_setting('hope.hist.sale_three') AND prodcode = v_mouse;
    IF v_price IS DISTINCT FROM 300.00 THEN RAISE EXCEPTION 'third Sale should record 300.00 (client price ignored), got %', v_price; END IF;

    SELECT total_amount::numeric INTO v_total FROM public.sales_totals WHERE transno = current_setting('hope.hist.sale_one');
    IF v_total IS DISTINCT FROM 200.00 THEN RAISE EXCEPTION 'first Sale total should be 2 x 100.00 = 200.00, got %', v_total; END IF;
    SELECT total_amount::numeric INTO v_total FROM public.sales_totals WHERE transno = current_setting('hope.hist.sale_two');
    IF v_total IS DISTINCT FROM 400.00 THEN RAISE EXCEPTION 'second Sale total should be 400.00, got %', v_total; END IF;
    SELECT total_amount::numeric INTO v_total FROM public.sales_totals WHERE transno = current_setting('hope.hist.sale_three');
    IF v_total IS DISTINCT FROM 600.00 THEN RAISE EXCEPTION 'third Sale total should be 600.00, got %', v_total; END IF;

    -- A recorded price cannot be changed afterwards, not even by the server role.
    BEGIN
        SET LOCAL ROLE service_role;
        UPDATE public.salesdetail SET unitprice = 999.99
         WHERE transno = current_setting('hope.hist.sale_one') AND prodcode = v_mouse;
        RAISE EXCEPTION 'a recorded Sale price was changed';
    EXCEPTION WHEN SQLSTATE '23514' THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'sale_detail_unitprice_immutable' THEN RAISE; END IF;
    END;
END;
$scenario$;
RESET ROLE;

-- Same scenario with dated price changes (May 100, August 200, current 300): a new Sale
-- dated today records the current price, not an older one.
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (CURRENT_DATE - 200, :'keyboard', 100.00),
       (CURRENT_DATE - 100, :'keyboard', 200.00),
       (CURRENT_DATE - 10, :'keyboard', 300.00);
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'sale_dated', CURRENT_DATE, :'test_customer', :'test_employee');
SET LOCAL ROLE service_role;
INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES (:'sale_dated', :'keyboard', 1);
RESET ROLE;
DO $dated$
BEGIN
    IF (SELECT unitprice FROM public.salesdetail
         WHERE transno = current_setting('hope.hist.sale_dated') AND prodcode = current_setting('hope.hist.keyboard'))
       IS DISTINCT FROM 300.00 THEN
        RAISE EXCEPTION 'a new Sale dated today must record the current price 300.00';
    END IF;
END;
$dated$;

-- Supabase API roles (the publishable key is public) cannot change prices or Sale lines:
-- row-level security has no policy for them, so writes are refused or reach no rows.
DO $api_roles$
DECLARE
    v_role text;
    v_count integer;
BEGIN
    FOREACH v_role IN ARRAY ARRAY['authenticated', 'anon'] LOOP
        EXECUTE format('SET LOCAL ROLE %I', v_role);
        BEGIN
            INSERT INTO public.pricehist (effdate, prodcode, unitprice)
            VALUES (CURRENT_DATE + 1, current_setting('hope.hist.mouse'), 1.00);
            RAISE EXCEPTION '% inserted a price directly', v_role;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
        UPDATE public.pricehist SET unitprice = 1.00 WHERE prodcode = current_setting('hope.hist.mouse');
        GET DIAGNOSTICS v_count = ROW_COUNT;
        IF v_count <> 0 THEN RAISE EXCEPTION '% changed % price rows directly', v_role, v_count; END IF;
        UPDATE public.salesdetail SET quantity = 99 WHERE transno = current_setting('hope.hist.sale_one');
        GET DIAGNOSTICS v_count = ROW_COUNT;
        IF v_count <> 0 THEN RAISE EXCEPTION '% changed % Sale lines directly', v_role, v_count; END IF;
        BEGIN
            INSERT INTO public.salesdetail (transno, prodcode, quantity)
            VALUES (current_setting('hope.hist.sale_dated'), current_setting('hope.hist.mouse'), 1);
            RAISE EXCEPTION '% inserted a Sale line directly', v_role;
        EXCEPTION WHEN insufficient_privilege THEN NULL;
        END;
        RESET ROLE;
    END LOOP;

    IF (SELECT unitprice FROM public.pricehist WHERE effdate = CURRENT_DATE AND prodcode = current_setting('hope.hist.mouse'))
       IS DISTINCT FROM 300.00 THEN
        RAISE EXCEPTION 'a refused API write still changed the mouse price';
    END IF;
END;
$api_roles$;

ROLLBACK;
