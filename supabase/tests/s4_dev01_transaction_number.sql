-- S4-DEV-01 transaction-number regression test. Run in a disposable database.
\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
    v_function regprocedure := 'public.next_sales_transno()'::regprocedure;
    v_default text;
BEGIN
    IF NOT pg_catalog.has_function_privilege('service_role', v_function, 'EXECUTE')
       OR pg_catalog.has_function_privilege('authenticated', v_function, 'EXECUTE')
       OR pg_catalog.has_function_privilege('anon', v_function, 'EXECUTE')
       OR NOT pg_catalog.has_sequence_privilege('service_role', 'public.sales_transno_seq', 'USAGE')
       OR pg_catalog.has_sequence_privilege('authenticated', 'public.sales_transno_seq', 'USAGE')
       OR pg_catalog.has_sequence_privilege('anon', 'public.sales_transno_seq', 'USAGE') THEN
        RAISE EXCEPTION 'Sales transaction number privileges are not restricted to service_role';
    END IF;
    SELECT pg_catalog.pg_get_expr(d.adbin, d.adrelid) INTO v_default
      FROM pg_catalog.pg_attrdef AS d
      JOIN pg_catalog.pg_attribute AS a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
     WHERE d.adrelid = 'public.sales'::regclass AND a.attname = 'transno';
    IF v_default IS NULL OR v_default !~ 'next_sales_transno\(\)' THEN
        RAISE EXCEPTION 'Sales.transno must use the database-generated default';
    END IF;
END;
$test$;

SET LOCAL ROLE service_role;
DO $test$
DECLARE
    v_customer varchar(5);
    v_employee varchar(5);
    v_transno varchar(8);
    v_max_existing bigint;
    v_numbers varchar(8)[];
    v_unique bigint;
BEGIN
    SELECT custno INTO v_customer FROM public.customer_active ORDER BY custno LIMIT 1;
    SELECT empno INTO v_employee FROM public.employee_active
     WHERE sepdate IS NULL ORDER BY empno LIMIT 1;
    SELECT COALESCE(MAX(substring(transno FROM '^TR([0-9]{6})$')::bigint), 0)
      INTO v_max_existing FROM public.sales;
    IF v_customer IS NULL OR v_employee IS NULL THEN
        RAISE EXCEPTION 'Transaction-number test requires an active Customer and employed Employee fixture';
    END IF;

    INSERT INTO public.sales (salesdate, custno, empno)
    VALUES (DATE '2026-01-01', v_customer, v_employee)
    RETURNING transno INTO v_transno;
    IF v_transno !~ '^TR[0-9]{6}$' OR substring(v_transno FROM 3)::bigint <= v_max_existing THEN
        RAISE EXCEPTION 'Sales header did not receive the next transaction number: %', v_transno;
    END IF;

    SELECT array_agg(public.next_sales_transno()) INTO v_numbers FROM generate_series(1, 100);
    SELECT count(DISTINCT value) INTO v_unique FROM unnest(v_numbers) AS generated(value);
    IF v_unique <> 100 THEN RAISE EXCEPTION 'Sequence produced duplicate numbers across repeated allocations'; END IF;
END;
$test$;

ROLLBACK;
