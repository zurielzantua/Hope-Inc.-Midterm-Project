# S4-TST-03 — Seven reports and their permissions

Issue: [#82](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/82).
Run: 2026-12-09, `ed1f583`, local app and Supabase.

| Report / condition | Reproduction and actual evidence |
| --- | --- |
| Top Customers, Top Products, Top Sales | Pass — Admin requests on `2011-02-01`, Top N 5, returned 200 for all three. `s4_dba_03_report_queries.sql` verified range/ranking, Top N, totals agreeing across the three reports, and omission of zero-amount sales. |
| Product Master List | Pass — live Admin endpoint returned 200; Node tests exercised the resolved current price and missing-price display. |
| Active Employees, All Employees | Pass — live Admin endpoints returned 200; Node fixtures verified employment status and User birth-date omission. |
| Employee Job History | Pass — live Admin request with `employee=Q9001` returned 200; the suite verified employee selection and date ordering. |
| Per-report rights | Pass — local User with Top Sales got 200 there and 403 for Top Customers; report suite exercised per-report denial before data access. |
| Print and Save as PDF | Automated markup checks passed for printable report content and hidden navigation. Browser print/PDF output is pending for the submitted environment. |

Re-run `node --test tests/s4-dev04-reports.test.mjs` and the report query SQL test.
On the final deployment, manually print all report types and check title,
columns, dates and absence of navigation chrome.
