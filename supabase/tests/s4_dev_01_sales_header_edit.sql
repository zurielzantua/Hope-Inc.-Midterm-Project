-- S4-DEV-01 regression test for atomic Sale-header editing and line repricing.
-- Run after all candidate migrations, the S4-DEV-01 atomic edit migration and
-- its 20261208090000 follow-up (header edits skip soft-deleted lines) on an
-- isolated disposable PostgreSQL database. All fixtures roll back.
\set ON_ERROR_STOP on

SELECT 'C' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_customer,
       'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_employee,
       'PA' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS product_a,
       'PB' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS product_b,
       'PC' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS product_c,
       'TR' || lpad(floor(random() * 1000000)::integer::text, 6, '0') AS test_sale
 \gset

BEGIN;
SELECT pg_catalog.set_config('hope.s4_dev_01.customer', :'test_customer', true),
       pg_catalog.set_config('hope.s4_dev_01.employee', :'test_employee', true),
       pg_catalog.set_config('hope.s4_dev_01.product_a', :'product_a', true),
       pg_catalog.set_config('hope.s4_dev_01.product_b', :'product_b', true),
       pg_catalog.set_config('hope.s4_dev_01.product_c', :'product_c', true),
       pg_catalog.set_config('hope.s4_dev_01.sale', :'test_sale', true);

DO $contract$
DECLARE
    v_function regprocedure :=
        'public.update_sale_and_reprice(character varying,date,character varying,character varying)'::regprocedure;
BEGIN
    IF NOT (SELECT NOT prosecdef AND proconfig @> ARRAY['search_path=""']
              FROM pg_catalog.pg_proc WHERE oid = v_function) THEN
        RAISE EXCEPTION 'Sale edit function must be SECURITY INVOKER with an empty search_path';
    END IF;
    IF NOT pg_catalog.has_function_privilege('service_role', v_function, 'EXECUTE')
       OR pg_catalog.has_function_privilege('anon', v_function, 'EXECUTE')
       OR pg_catalog.has_function_privilege('authenticated', v_function, 'EXECUTE')
       OR EXISTS (
            SELECT 1
              FROM pg_catalog.pg_proc AS p
              CROSS JOIN LATERAL pg_catalog.aclexplode(
                  COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
              ) AS acl
             WHERE p.oid = v_function
               AND acl.grantee = 0
               AND acl.privilege_type = 'EXECUTE'
       ) THEN
        RAISE EXCEPTION 'Sale edit function must be executable only by service_role';
    END IF;
END;
$contract$;

SET LOCAL ROLE service_role;

INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'test_customer', 'S4 DEV01 edit test', 'Test address', '30D');

INSERT INTO public.employee (empno, firstname, lastname, gender, hiredate)
VALUES (:'test_employee', 'Sale', 'Edit Test', 'F', DATE '2020-01-01');

INSERT INTO public.product (prodcode, description, unit)
VALUES
    (:'product_a', 'S4 DEV01 edit A', 'ea'),
    (:'product_b', 'S4 DEV01 edit B', 'ea'),
    (:'product_c', 'S4 DEV01 edit C', 'ea');

INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES
    (DATE '2025-01-01', :'product_a', 10.00),
    (DATE '2025-02-01', :'product_a', 20.00),
    (DATE '2025-01-01', :'product_b', 5.00),
    (DATE '2025-01-01', :'product_c', 7.00),
    (DATE '2025-02-01', :'product_c', 12.00);

INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'test_sale', DATE '2025-01-15', :'test_customer', :'test_employee');

INSERT INTO public.salesdetail (transno, prodcode, quantity)
VALUES
    (:'test_sale', :'product_a', 2.00),
    (:'test_sale', :'product_b', 3.00),
    (:'test_sale', :'product_c', 1.00);

UPDATE public.salesdetail
   SET is_deleted = true
 WHERE transno = :'test_sale'
   AND prodcode = :'product_c';

DO $test$
DECLARE
    v_sale text := current_setting('hope.s4_dev_01.sale');
    v_product_a text := current_setting('hope.s4_dev_01.product_a');
    v_product_b text := current_setting('hope.s4_dev_01.product_b');
    v_product_c text := current_setting('hope.s4_dev_01.product_c');
    v_price numeric(10,2);
    v_total numeric(10,2);
    v_blocked boolean := false;
    v_message text;
    v_stamp text;
    v_deleted_stamp text;
BEGIN
    IF (SELECT unitprice FROM public.salesdetail
         WHERE transno = v_sale AND prodcode = v_product_a) IS DISTINCT FROM 10.00::numeric
       OR (SELECT total_amount::numeric FROM public.sales_totals WHERE transno = v_sale) IS DISTINCT FROM 35.00::numeric THEN
        RAISE EXCEPTION 'initial snapshot or total is incorrect';
    END IF;

    BEGIN
        UPDATE public.salesdetail
           SET unitprice = 99.99
         WHERE transno = v_sale AND prodcode = v_product_a;
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'sale_detail_unitprice_immutable' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'direct Sale Detail price mutation was accepted';
    END IF;

    UPDATE public.pricehist
       SET is_deleted = true
     WHERE prodcode = v_product_b AND effdate = DATE '2025-01-01';

    v_blocked := false;
    BEGIN
        PERFORM public.update_sale_and_reprice(
            v_sale, DATE '2025-02-15',
            current_setting('hope.s4_dev_01.customer')::varchar(5),
            current_setting('hope.s4_dev_01.employee')::varchar(5)
        );
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'sale_detail_price_not_available' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'Sale date changed although a line had no eligible price';
    END IF;

    IF (SELECT salesdate FROM public.sales WHERE transno = v_sale) IS DISTINCT FROM DATE '2025-01-15'
       OR (SELECT unitprice FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_a) IS DISTINCT FROM 10.00::numeric
       OR (SELECT unitprice FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_b) IS DISTINCT FROM 5.00::numeric
       OR (SELECT unitprice FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c) IS DISTINCT FROM 7.00::numeric THEN
        RAISE EXCEPTION 'failed Sale edit partially changed its header or line snapshots';
    END IF;
    IF COALESCE(current_setting('hope.sale_reprice_transno', true), '') <> '' THEN
        RAISE EXCEPTION 'failed Sale edit left its one-statement reprice authorization enabled';
    END IF;

    UPDATE public.pricehist
       SET is_deleted = false
     WHERE prodcode = v_product_b AND effdate = DATE '2025-01-01';

    -- Inactive lines must not be price-checked: remove every eligible price of
    -- the soft-deleted line C; the edit must still succeed.
    UPDATE public.pricehist
       SET is_deleted = true
     WHERE prodcode = v_product_c;

    SELECT stamp INTO v_deleted_stamp FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c;
    IF v_deleted_stamp IS NULL OR v_deleted_stamp NOT ILIKE 'DELETED %' THEN
        RAISE EXCEPTION 'soft-deleted line fixture has no DELETED stamp: %', v_deleted_stamp;
    END IF;

    IF NOT public.update_sale_and_reprice(
        v_sale, DATE '2025-02-15',
        current_setting('hope.s4_dev_01.customer')::varchar(5),
        current_setting('hope.s4_dev_01.employee')::varchar(5)
    ) THEN
        RAISE EXCEPTION 'active Sale was not updated';
    END IF;

    SELECT unitprice INTO v_price FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_a;
    IF v_price IS DISTINCT FROM 20.00::numeric THEN
        RAISE EXCEPTION 'active line A was not repriced at the new Sale date: %', v_price;
    END IF;
    SELECT unitprice INTO v_price FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_b;
    IF v_price IS DISTINCT FROM 5.00::numeric THEN
        RAISE EXCEPTION 'active line B snapshot changed incorrectly: %', v_price;
    END IF;
    -- Regression: the header edit must leave soft-deleted lines untouched; it
    -- used to clear their unit price and turn their DELETE stamp into EDIT.
    SELECT unitprice INTO v_price FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c;
    IF v_price IS DISTINCT FROM 7.00::numeric
       OR NOT (SELECT is_deleted FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c) THEN
        RAISE EXCEPTION 'Sale edit changed an inactive line snapshot: %', v_price;
    END IF;
    SELECT stamp INTO v_stamp FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c;
    IF v_stamp IS DISTINCT FROM v_deleted_stamp THEN
        RAISE EXCEPTION 'Sale edit overwrote an inactive line stamp: % -> %', v_deleted_stamp, v_stamp;
    END IF;
    SELECT total_amount::numeric INTO v_total FROM public.sales_totals WHERE transno = v_sale;
    IF v_total IS DISTINCT FROM 55.00::numeric THEN
        RAISE EXCEPTION 'Sale total did not reflect its reprice: %', v_total;
    END IF;
    SELECT stamp INTO v_stamp FROM public.sales WHERE transno = v_sale;
    IF v_stamp IS NULL OR v_stamp NOT ILIKE 'EDITED %' THEN
        RAISE EXCEPTION 'Sale edit did not update its audit stamp: %', v_stamp;
    END IF;

    v_blocked := false;
    BEGIN
        UPDATE public.salesdetail
           SET is_deleted = false
         WHERE transno = v_sale AND prodcode = v_product_c;
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_message = MESSAGE_TEXT;
        IF v_message <> 'sale_detail_price_not_available' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'inactive line was restored without an eligible price at the edited Sale date';
    END IF;

    UPDATE public.pricehist
       SET is_deleted = false
     WHERE prodcode = v_product_c;

    UPDATE public.salesdetail
       SET is_deleted = false
     WHERE transno = v_sale AND prodcode = v_product_c;
    IF (SELECT unitprice FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c) IS DISTINCT FROM 12.00::numeric THEN
        RAISE EXCEPTION 'restored line was not re-snapshotted at its edited Sale date';
    END IF;
    IF (SELECT stamp FROM public.salesdetail WHERE transno = v_sale AND prodcode = v_product_c) NOT ILIKE 'RESTORED %' THEN
        RAISE EXCEPTION 'restored line did not get a RESTORED stamp';
    END IF;
    SELECT total_amount::numeric INTO v_total FROM public.sales_totals WHERE transno = v_sale;
    IF v_total IS DISTINCT FROM 67.00::numeric THEN
        RAISE EXCEPTION 'restored line total is incorrect: %', v_total;
    END IF;

    IF public.update_sale_and_reprice(
        'TR999999', DATE '2025-02-15',
        current_setting('hope.s4_dev_01.customer')::varchar(5),
        current_setting('hope.s4_dev_01.employee')::varchar(5)
    ) THEN
        RAISE EXCEPTION 'missing Sale was reported as updated';
    END IF;
    IF COALESCE(current_setting('hope.sale_reprice_transno', true), '') <> '' THEN
        RAISE EXCEPTION 'successful Sale edit left its one-statement reprice authorization enabled';
    END IF;
END;
$test$;

ROLLBACK;
