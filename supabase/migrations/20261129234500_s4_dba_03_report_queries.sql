-- S4-DBA-03: bounded, read-only report queries consumed by the Superadmin-aware app layer.
-- Report totals omit active Sales whose S4-DBA-01 total is NULL because a line is unpriced.

CREATE FUNCTION public.report_top_customers(p_from date, p_to date, p_top_n integer)
RETURNS TABLE (custno varchar(5), custname varchar, sales_total text)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $function$
    SELECT s.custno,
           c.custname,
           round(sum(t.total_amount::numeric), 2)::text AS sales_total
      FROM public.sales_active AS s
      JOIN public.sales_totals AS t ON t.transno = s.transno
      JOIN public.customer_active AS c ON c.custno = s.custno
     WHERE p_from IS NOT NULL
       AND p_to IS NOT NULL
       AND p_from <= p_to
       AND p_top_n BETWEEN 1 AND 100
       AND s.salesdate BETWEEN p_from AND p_to
       AND t.total_amount IS NOT NULL
     GROUP BY s.custno, c.custname
     ORDER BY sum(t.total_amount::numeric) DESC, s.custno ASC
     LIMIT p_top_n;
$function$;

CREATE FUNCTION public.report_top_products(p_from date, p_to date, p_top_n integer)
RETURNS TABLE (prodcode varchar(6), description varchar, total_quantity text, sales_total text)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $function$
    SELECT l.prodcode,
           p.description,
           round(sum(l.quantity), 2)::text AS total_quantity,
           round(sum(l.linetotal::numeric), 2)::text AS sales_total
      FROM public.v_saleline AS l
      JOIN public.sales_totals AS t
        ON t.transno = l.transno
       AND t.total_amount IS NOT NULL
      JOIN public.product_active AS p ON p.prodcode = l.prodcode
     WHERE p_from IS NOT NULL
       AND p_to IS NOT NULL
       AND p_from <= p_to
       AND p_top_n BETWEEN 1 AND 100
       AND l.salesdate BETWEEN p_from AND p_to
     GROUP BY l.prodcode, p.description
     ORDER BY sum(l.linetotal::numeric) DESC, sum(l.quantity) DESC, l.prodcode ASC
     LIMIT p_top_n;
$function$;

CREATE FUNCTION public.report_top_sales(p_from date, p_to date, p_top_n integer)
RETURNS TABLE (transno varchar(8), salesdate date, custno varchar(5), custname varchar, sales_total text, employee_name text)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $function$
    SELECT s.transno,
           s.salesdate,
           s.custno,
           c.custname,
           t.total_amount AS sales_total,
           NULLIF(concat_ws(' ', NULLIF(btrim(e.firstname), ''), NULLIF(btrim(e.lastname), '')), '') AS employee_name
      FROM public.sales_active AS s
      JOIN public.sales_totals AS t
        ON t.transno = s.transno
       AND t.total_amount IS NOT NULL
      LEFT JOIN public.customer_active AS c ON c.custno = s.custno
      LEFT JOIN public.employee_active AS e ON e.empno = s.empno
     WHERE p_from IS NOT NULL
       AND p_to IS NOT NULL
       AND p_from <= p_to
       AND p_top_n BETWEEN 1 AND 100
       AND s.salesdate BETWEEN p_from AND p_to
     ORDER BY t.total_amount::numeric DESC, s.salesdate DESC, s.transno DESC
     LIMIT p_top_n;
$function$;

REVOKE ALL ON FUNCTION public.report_top_customers(date, date, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.report_top_products(date, date, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.report_top_sales(date, date, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_top_customers(date, date, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.report_top_products(date, date, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.report_top_sales(date, date, integer) TO service_role;

COMMENT ON FUNCTION public.report_top_customers(date, date, integer) IS
    'Ranks Customers by complete active Sale totals in an inclusive date range; Top N is 1–100 and decimal totals are text.';
COMMENT ON FUNCTION public.report_top_products(date, date, integer) IS
    'Ranks Products by complete active Sale line amount, then quantity; Top N is 1–100 and exact values are text.';
COMMENT ON FUNCTION public.report_top_sales(date, date, integer) IS
    'Ranks complete active Sales by S4-DBA-01 total in an inclusive date range; Top N is 1–100.';
