# S4-DBA-03 Report Query Contract

Each Top report RPC accepts an inclusive `p_from`/`p_to` date range and `p_top_n` from 1 through 100. Results are read-only, deterministic on ties, and return exact decimal quantities/totals as text.

## Seven report data contracts

The first four reports reuse the existing database views/RPCs through the server-side report adapter in `lib/reports-server.ts`; the final three use the DBA-owned RPCs below. The adapter checks the report right before selecting data and returns only the fields allowed for that report.

| Report | Read path | Required behavior |
|---|---|---|
| Product Master List | `product_active` plus batched `product_prices_as_of` | Active Products only; use the Manila as-of date and exclude future prices. A Product without an eligible price returns no current price. |
| Active Employees | `employee_active` for User; `employee` for Admin/Superadmin | Filter to `sepdate IS NULL`; manager rows may include Status/Stamp, but never Birth Date. |
| All Employees | `employee_active` for User; `employee` for Admin/Superadmin | User sees active records only; manager view can include separated and soft-deleted records. Do not return Birth Date. |
| Employee Job History | S3 HR history query via `jobHistoryDependencies` | Requires both Reports `employee_job_history` and HR `view_job_history`; salary is returned only after these server-side checks. |
| Top Customers | `report_top_customers(date,date,integer)` | Inclusive Sales Date range; Top N 1–100; complete, priced active Sales only. |
| Top Products | `report_top_products(date,date,integer)` | Inclusive Sales Date range; Top N 1–100; rank by Sales amount, then quantity and Product Code. |
| Top Sales | `report_top_sales(date,date,integer)` | Inclusive Sales Date range; Top N 1–100; complete, priced active Sales only. |

The Student Guide §3.7 shows Top Products ranked by Sales Amount; quantity is returned as an additional exact value and used as a deterministic tie-break. Product and Employee report behavior is tested in `tests/s4-dev04-reports.test.mjs`; the three database RPCs are tested in `supabase/tests/s4_dba_03_report_queries.sql`.

| RPC | Result columns | Ranking |
|---|---|---|
| `report_top_customers(date,date,integer)` | `custno`, `custname`, `sales_total` | Sales total descending, Customer No. ascending |
| `report_top_products(date,date,integer)` | `prodcode`, `description`, `total_quantity`, `sales_total` | Sales amount descending, then quantity descending, Product Code ascending |
| `report_top_sales(date,date,integer)` | `transno`, `salesdate`, `custno`, `custname`, `sales_total`, `employee_name` | Sales total descending, Sales Date descending, Transaction No. descending |

All queries use active Sales, active Products/Customers, the S4-DBA-01 `v_saleline`/`sales_totals` contracts, and the Sales Date for effective-price amounts. A Sale with an unavailable total is excluded as a whole from all three rankings so a partial line sum cannot look like a complete transaction. The application reports this exclusion to the user.

Functions use `SECURITY INVOKER`, an empty search path, and `service_role` execution only. The server separately checks the corresponding report right before calling them. The function result contains only report columns; no audit payloads, birth dates, passwords, tokens, or salary fields are returned.
