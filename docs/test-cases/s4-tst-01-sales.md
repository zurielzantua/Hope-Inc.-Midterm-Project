# S4-TST-01 — Sales transactions and historical pricing

Issue: [#92](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/92).
Run: 2026-12-09, `ed1f583`, local app and seeded Supabase.

| ID | Reproduction and expected result | Observed |
| --- | --- | --- |
| SALE-01 | Open existing `TR000075` and inspect `/api/sales/TR000075/details`. | Pass — four lines returned and app HTML showed NB0005 at its historical amount. Database: NB0005 unit 1,184.72, line 5,923.60; all four lines sum to 10,041.28. |
| SALE-02 | Add NB0005 ×2 and AM0001 ×1 to a temporary sale dated 2011-02-01 and reopen. | Pass — both lines persisted; total was 2,407.71 (2 × 1,184.72 + 38.27). Fixture was soft-deleted after verification. |
| SALE-03 | Attempt to add a product without a price on the Sales Date, or submit an invalid customer/salesperson. | Pass — sales and details handler fixtures reject invalid references and the sales totals SQL test rejects absent effective prices. |
| SALE-04 | Add prices after creating a historical line and re-read its stored price. | Pass — `s4_dba_01_historical_sale_prices.sql` verified that newly priced Sales use the correct price and older snapshots do not change. |

Re-run `node --test tests/s4-dev01-sales.test.mjs
tests/s4-dev02-sales-details.test.mjs` on one line; run
`s4_dba_01_sales_totals.sql` and `s4_dba_01_historical_sale_prices.sql` in local
Supabase. For the final demo, repeat SALE-01 on the submitted URL.
