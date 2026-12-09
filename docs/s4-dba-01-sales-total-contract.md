# S4-DBA-01 Sales Amount Contract

## Query contract

`public.v_saleline` returns one row per active Sales Detail on an active Sale:

- `transno`, `salesdate`, `custno`, `empno`
- `prodcode`, `quantity`
- `unitprice`: the decimal price snapshot selected from the latest active PRICEHIST row with `effdate <= salesdate` when the line is created
- `linetotal`: `round(quantity * unitprice, 2)`, returned as a decimal string

Existing priced lines are backfilled from their Sale date. Existing lines with no eligible Price History row remain `NULL`; the migration does not invent historical prices. New active Sale Details and product/Sale reassignment require an eligible price. A later Price History edit or soft deletion does not change an existing line's snapshot. The migration takes child-before-parent table locks with `NOWAIT`; if a conflicting write transaction is active, it aborts before schema/data changes and must be retried after writes drain.

`public.sales_totals` returns `transno`, `total_amount` (decimal string or `NULL`), and `unpriced_line_count` for every Sale. A Sale with no active lines, including an inactive Sale, totals `0.00`. If any active line has no eligible price, `total_amount` is `NULL` and `unpriced_line_count` is positive; callers must treat the Sale as incomplete rather than showing a partial total.

Both views use `security_invoker` and are granted to `service_role` only. The application still checks the signed-in actor's Sales-module rights before using them. `salesdetail.unitprice` cannot be directly edited; changing the Sale or Product captures the effective price for the new combination.

## Rounding decision

Line amounts are rounded to two decimal places in PostgreSQL because unit prices and payments use a two-decimal currency scale. Transaction totals sum those rounded line amounts. PostgreSQL `numeric` arithmetic is used throughout, then serialized as text to avoid JSON number conversion to JavaScript floating point.

This local contract follows Student Guide §2.5's `v_saleline` example and S4-DBA-01 issue #102. Marco should review the view names, null-price behavior, and rounding before committing the assigned DB task.
