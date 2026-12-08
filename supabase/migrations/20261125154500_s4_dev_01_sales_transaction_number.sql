-- S4-DEV-01: allocate noneditable Sales transaction numbers from a sequence.
DO $$
DECLARE
    v_max_number bigint;
BEGIN
    SELECT MAX(substring(transno FROM '^TR([0-9]{6})$')::bigint)
      INTO v_max_number
      FROM public.sales;
    IF v_max_number >= 999999 THEN
        RAISE EXCEPTION 'Sales transaction number range TR000001–TR999999 is exhausted.';
    END IF;
END;
$$;

CREATE SEQUENCE public.sales_transno_seq AS bigint MINVALUE 1 START WITH 1 NO CYCLE;

SELECT setval(
    'public.sales_transno_seq',
    COALESCE(MAX(substring(transno FROM '^TR([0-9]{6})$')::bigint), 0) + 1,
    false
)
FROM public.sales;

CREATE FUNCTION public.next_sales_transno()
RETURNS varchar(8)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_number bigint;
BEGIN
    v_number := nextval('public.sales_transno_seq'::regclass);
    IF v_number > 999999 THEN
        RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'sales_transaction_number_exhausted';
    END IF;
    RETURN 'TR' || lpad(v_number::text, 6, '0');
END;
$$;

ALTER TABLE public.sales
    ALTER COLUMN transno SET DEFAULT public.next_sales_transno();

REVOKE ALL ON SEQUENCE public.sales_transno_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.sales_transno_seq TO service_role;
REVOKE ALL ON FUNCTION public.next_sales_transno() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_sales_transno() TO service_role;

COMMENT ON FUNCTION public.next_sales_transno() IS
    'Allocates a unique TR###### Sales transaction number, starting after existing numbered Sales records.';
