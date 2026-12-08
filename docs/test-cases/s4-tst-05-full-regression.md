# S4-TST-05 — Full local regression

Issue: [#76](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/76).
Run: 2026-12-09. Code and SQL snapshot `ed1f583`; live checks on the local
integration server backed by 43 applied migrations.

| Layer | Result and coverage |
| --- | --- |
| `node --test tests/*.test.mjs` | 546 passed, 0 failed. Auth/reset, account role/right checks, Customers, Products, Price History, HR, Sales, Payments, Reports and audit. |
| `tsc --noEmit --incremental false` | Passed. |
| PostgreSQL regression files | 34 passed, 0 failed when run in the intended environments: 27 transactional checks against local Supabase, three read-only seed/index checks, four schema-fixture checks in empty PostgreSQL. The concurrency shell suite was not rerun. |
| Real HTTP and inbox | 43 assertions passed including fixture retirement. Superadmin, Admin and User signed in; checked approved-user onboarding, receipt reconciliation, historical Sale Details and report rights. |
| Audit role split | Superadmin GET 200; Admin GET 403. |

Open verification: hosted SMTP/reset and role walkthrough; actual print/PDF
output; final acceptance against the deployed commit. No manual or hosted
case was counted as a pass. See S4-TST-01 through S4-TST-04 for reproduction
and evidence.
