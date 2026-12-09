# S4-UIX-08 — Status labels and money display guide

One reference for how every ERP screen shows record status, account status and amounts, so new
screens stay consistent with the guide figures.

## Record status (managers only; Users never see Status or Stamp)

| State | Label | Row style | Actions |
| --- | --- | --- | --- |
| Active | Active | normal row | Edit, Delete |
| Deleted | Inactive | shaded `bg-cloud`, `text-muted` (4.96:1 after S2-UIX-06) | Restore only; Edit is hidden |

Status tabs always read **Active / Inactive / All** with counts.

## Employment status (Human Resources)

Separated and Deleted are different facts. An employee can be Separated and still Active as a
record. Show "Separated" from the separation date; show the record status separately.

## Account status (User Management)

| State | Label | Color token |
| --- | --- | --- |
| Approved, not blocked | Active | success |
| Waiting for approval | Pending | warning (4.79:1 on its badge after S2-UIX-06) |
| Blocked | Blocked | error |

## Money

- Format: `$` with thousands separators and two decimals, e.g. `$5,923.60` (guide Figs. 23 and 34).
- Missing or unpriced amounts: an em dash "—", never `$0.00`.
- Negative balances keep the sign (`-$12.50`) and are labeled **Overpaid**.
- A deleted sale shows a total of `$0.00` because its lines are deleted first (guide section 4.3).
- Quantities drop trailing zeros in reports (`444`, `1.5`).

## Stamp

`ACTION actor YYYY-MM-DD H:MI AM` with ACTION one of CREATED, EDITED, DELETED, RESTORED
(checked by S2-DBA-09 and S3-DBA-09).
