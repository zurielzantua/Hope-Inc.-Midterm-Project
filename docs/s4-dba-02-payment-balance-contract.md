# S4-DBA-02 Payment Balance Contract

`public.sales_payment_balance` returns one row for every active Sale:

- `transno`, `custno`
- `sales_total`: S4-DBA-01 Sale total as decimal text, or `NULL` if any active line has no effective price
- `payments_total`: sum of active receipts, or `0.00` if none
- `balance`: `sales_total - payments_total`, or `NULL` when `sales_total` is unavailable

`public.customer_payment_balance` returns one row for every active Customer, including Customers without Sales. It sums all active Sales and active receipts. An unpriced active Sale makes that Customer's `sales_total` and `balance` `NULL`; receipts remain visible in `payments_total`.

`payment.amount` is required and must be greater than zero. The migration fails before changing the schema if existing rows violate that rule, so the data owner must resolve invalid legacy payments rather than having them silently omitted or counted as zero.

The views use `security_invoker`, expose decimal results as text, and grant `SELECT` only to `service_role`. Application routes still enforce the signed-in actor's role and report rights. The views do not reject overpayments; the resulting balance may be negative because no overpayment rule is defined in S4-DBA-02.

Dependencies: S4-DBA-01's `sales_totals` view and the existing `payment_active`, `sales_active`, and `customer_active` views. These names and null rules are consumed by S4-DEV-03, S4-DEV-06, and S4-DBA-03.
