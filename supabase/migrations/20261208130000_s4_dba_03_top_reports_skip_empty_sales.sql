-- S4-DBA-03 follow-up: Top reports skip Sales that have no amount.
--
-- An active Sale whose lines are all soft-deleted has total 0.00 (S4-DBA-01:
-- a Sale total is the sum of its ACTIVE lines). Top Customers then listed its
-- customer at 0.00 and Top Sales listed the Sale at 0.00, although nothing was
-- sold. Student Guide §3.7 defines these reports as rankings of what was sold
-- in the date range ("Top Sales: the largest sales in a date range") and its
-- TRY IT check requires Top Products = Top Customers = sum of the sales.
--
-- Rule (all three reports): only Sales with a positive complete total count,
-- and a customer/product is listed only when its amount in the range is
-- positive. Sales with NULL totals (an unpriced line) stay excluded as before.
-- Zero-amount Sales add nothing to any total, so
--   sum(Top Customers) = sum(Top Products) = sum(Top Sales)
-- still holds when Top N covers every row.
--
-- Same signatures, grants and SECURITY INVOKER/STABLE/search_path as
-- 20261129234500_s4_dba_03_report_queries.sql; only the bodies change.

CREATE OR REPLACE FUNCTION public.report_top_customers(p_from date, p_to date, p_top_n integer)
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
       AND t.total_amount::numeric > 0
     GROUP BY s.custno, c.custname
    HAVING sum(t.total_amount::numeric) > 0
     ORDER BY sum(t.total_amount::numeric) DESC, s.custno ASC
     LIMIT p_top_n;
$function$;

CREATE OR REPLACE FUNCTION public.report_top_products(p_from date, p_to date, p_top_n integer)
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
       AND t.total_amount::numeric > 0
      JOIN public.product_active AS p ON p.prodcode = l.prodcode
     WHERE p_from IS NOT NULL
       AND p_to IS NOT NULL
       AND p_from <= p_to
       AND p_top_n BETWEEN 1 AND 100
       AND l.salesdate BETWEEN p_from AND p_to
     GROUP BY l.prodcode, p.description
    HAVING sum(l.linetotal::numeric) > 0
     ORDER BY sum(l.linetotal::numeric) DESC, sum(l.quantity) DESC, l.prodcode ASC
     LIMIT p_top_n;
$function$;

CREATE OR REPLACE FUNCTION public.report_top_sales(p_from date, p_to date, p_top_n integer)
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
       AND t.total_amount::numeric > 0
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

COMMENT ON FUNCTION public.report_top_customers(date, date, integer) IS
    'Ranks Customers by complete, positive active Sale totals in an inclusive date range (customers at 0.00 are not listed); Top N is 1–100 and decimal totals are text.';
COMMENT ON FUNCTION public.report_top_products(date, date, integer) IS
    'Ranks Products by active line amount on complete, positive active Sales, then quantity; Top N is 1–100 and exact values are text.';
COMMENT ON FUNCTION public.report_top_sales(date, date, integer) IS
    'Ranks complete active Sales with a positive S4-DBA-01 total in an inclusive date range; Top N is 1–100.';
