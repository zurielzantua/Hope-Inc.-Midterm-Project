# S4-TST-02 — Payments and balances

Issue: [#85](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/85).
Run: 2026-12-09, `ed1f583`, local app and seeded Supabase.

| ID | Reproduction and expected result | Observed |
| --- | --- | --- |
| PAY-01 | As Admin, record a 100.00 receipt against the test sale of 2,407.71 and reload Payments. | Pass — POST returned 201 and the open balance was 2,307.71; the Sales total did not change. |
| PAY-02 | Aggregate two fixture sales for one customer. | Pass — SQL fixtures gave Sales of 40.63, payments of 19.25, and balance of 21.38. The restored/deleted payment path also recalculated the balance. |
| PAY-03 | Submit an invalid reference, zero amount, duplicate receipt, or a date before the sale. | Pass — the Node payment/validation suites checked rejection; SQL fixture checks rejected invalid monetary data. |
| PAY-04 | As a User with Sales rights, open the Payments endpoint. | Pass — live HTTP 403; Admin was able to read and record payment on the same sale. |

Re-run `node --test tests/s4-dev03-*.test.mjs tests/s4-dev06-customer-balances.test.mjs`
and `supabase/tests/s4_dba_02_payment_balances.sql`. The test receipt and its sale
were retired through the standard status actions after the local run.
