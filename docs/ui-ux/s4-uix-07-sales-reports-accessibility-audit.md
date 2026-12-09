# S4-UIX-07 — Sales and Reports accessibility audit

Reviewed 2026-12-09 against WCAG 2.2 AA on the Sales list, Sale Details, Payments, Customer
Balances and the seven reports.

| # | Check | Result | Notes |
| --- | --- | --- | --- |
| 1 | Sales table caption and headers | Passes | `sr-only` caption and 8 `scope="col"` headers |
| 2 | Money columns | Passes | One shared `$` format with two decimals; missing amounts show "—", not $0.00 (S4-DEV-11) |
| 3 | Overpaid balances | Passes | Flagged with the word "Overpaid", not color alone |
| 4 | Pending badge on User Management | Failed at 3.92:1, passes at 4.79:1 after S2-UIX-06 | |
| 5 | Wide report tables on small screens | Failed (mouse-only horizontal scroll), fixed by S4-UIX-06 | The table region is focusable and labeled by the report title |
| 6 | Report filters (From, To, Top N) | Passes | Visible labels; invalid input gives a message and a "Choose again" link |
| 7 | Print / Save as PDF | Passes | Sidebar, account bar and buttons are hidden in print; the table header repeats on each page |
| 8 | Payments for Users | Passes | The screen explains that Payments are for Admins and Superadmins |

## Recommendation

Mark invalid Payment and Sale Detail fields with `aria-invalid` and `aria-describedby`, as
recommended for the HR forms (S3-UIX-07).
