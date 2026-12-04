-- S4-DBA-05 regression test. Run after the migration in a disposable database.
-- Synthetic rows and audit entries are rolled back.
\set ON_ERROR_STOP on

SELECT 'C' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_customer,
       'E' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4)) AS test_employee,
       'P' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 5)) AS test_product,
       'TX' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS test_sale,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS test_receipt,
       'OR' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6)) AS null_receipt
\gset

BEGIN;
SELECT pg_catalog.set_config('hope.s4_dba_05.customer', :'test_customer', true),
       pg_catalog.set_config('hope.s4_dba_05.employee', :'test_employee', true),
       pg_catalog.set_config('hope.s4_dba_05.product', :'test_product', true),
       pg_catalog.set_config('hope.s4_dba_05.sale', :'test_sale', true),
       pg_catalog.set_config('hope.s4_dba_05.receipt', :'test_receipt', true),
       pg_catalog.set_config('hope.s4_dba_05.null_receipt', :'null_receipt', true);
SET LOCAL ROLE service_role;

INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'test_customer', 'DBA05 test', 'Test address', '30D');
INSERT INTO public.employee (empno, firstname, lastname, gender, hiredate)
VALUES (:'test_employee', 'Sales', 'Guard Test', 'F', DATE '2020-01-01');
INSERT INTO public.product (prodcode, description, unit)
VALUES (:'test_product', 'DBA05 Product', 'ea');
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (DATE '2025-01-01', :'test_product', 10.00);
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'test_sale', DATE '2025-01-20', :'test_customer', :'test_employee');
INSERT INTO public.salesdetail (transno, prodcode, quantity)
VALUES (:'test_sale', :'test_product', 1.00);
INSERT INTO public.payment (orno, paydate, amount, transno)
VALUES (:'test_receipt', DATE '2025-01-21', 1.00, :'test_sale');

DO $test$
DECLARE
    v_customer text := current_setting('hope.s4_dba_05.customer');
    v_product text := current_setting('hope.s4_dba_05.product');
    v_sale text := current_setting('hope.s4_dba_05.sale');
    v_receipt text := current_setting('hope.s4_dba_05.receipt');
    v_null_receipt text := current_setting('hope.s4_dba_05.null_receipt');
    v_blocked boolean;
    v_error text;
    v_constraint text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
         WHERE conrelid = 'public.payment'::regclass
           AND conname = 'payment_active_transno_required'
           AND convalidated
    ) OR NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
         WHERE tgrelid = 'public.payment'::regclass
           AND tgname = 'payment_bi_require_active_sale'
           AND NOT tgisinternal
    ) OR NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_trigger
         WHERE tgrelid = 'public.salesdetail'::regclass
           AND tgname = 'salesdetail_bi_require_active_product'
           AND NOT tgisinternal
    ) THEN
        RAISE EXCEPTION 'Active Sale child guards or Payment link constraint are missing';
    END IF;

    v_blocked := false;
    BEGIN
        UPDATE public.sales SET is_deleted = TRUE WHERE transno = v_sale;
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
        IF v_error <> 'Cannot delete sales row: 2 active related record(s) still exist.' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked OR NOT EXISTS (SELECT 1 FROM public.sales_active WHERE transno = v_sale) THEN
        RAISE EXCEPTION 'Active Sale Detail and Payment did not block Sale deactivation';
    END IF;

    UPDATE public.salesdetail SET is_deleted = TRUE WHERE transno = v_sale AND prodcode = v_product;
    UPDATE public.payment SET is_deleted = TRUE WHERE orno = v_receipt;
    UPDATE public.sales SET is_deleted = TRUE WHERE transno = v_sale;

    v_blocked := false;
    BEGIN
        INSERT INTO public.payment (orno, paydate, amount, transno)
        VALUES (v_null_receipt, DATE '2025-01-22', 1.00, v_sale);
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
        IF v_error <> 'active_parent_required' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'A Payment was added to an inactive Sale'; END IF;

    v_blocked := false;
    BEGIN
        UPDATE public.salesdetail SET is_deleted = FALSE WHERE transno = v_sale AND prodcode = v_product;
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
        IF v_error <> 'active_parent_required' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'A Sale Detail was restored under an inactive Sale'; END IF;

    v_blocked := false;
    BEGIN
        INSERT INTO public.payment (orno, paydate, amount, transno)
        VALUES (v_null_receipt, DATE '2025-01-22', 1.00, NULL);
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT, v_constraint = CONSTRAINT_NAME;
        IF v_error <> 'active_parent_required' AND v_constraint <> 'payment_active_transno_required' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'An active Payment without a Sale link was accepted'; END IF;

    UPDATE public.customer SET is_deleted = TRUE WHERE custno = v_customer;
    v_blocked := false;
    BEGIN
        UPDATE public.sales SET is_deleted = FALSE WHERE transno = v_sale;
    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
        IF v_error <> 'active_parent_required' THEN RAISE; END IF;
        v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'A Sale was restored under an inactive Customer'; END IF;
    UPDATE public.customer SET is_deleted = FALSE WHERE custno = v_customer;
    UPDATE public.sales SET is_deleted = FALSE WHERE transno = v_sale;
    IF NOT EXISTS (SELECT 1 FROM public.sales_active WHERE transno = v_sale) THEN
        RAISE EXCEPTION 'Sale did not restore after its Customer was restored';
    END IF;
END;
$test$;

ROLLBACK;
