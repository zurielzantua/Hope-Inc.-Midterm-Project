# Sprint 4 Release Checklist and Demo Script

- **Issue:** [#84 — Release checklist and demo script](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/84)
- **Owner:** Scrum Master · Zuriel
- **Last updated:** 2026-12-08
- **Release decision:** **Not released yet.** The application is complete on its task branches and passes the local rebuild, but Sprint 3–4 work is not merged, the hosted database has not been upgraded and the Tester's Sprint 3–4 tasks have not started.

## Release checklist

### Engineering checks (local rebuild of all Sprint 1–4 work, 2026-12-08)

- [x] `npx supabase db reset` (Supabase CLI 3.0.0 on Docker): 43 migrations and `supabase/seed.sql` applied cleanly.
- [x] Unit tests `node --test tests/*.test.mjs`: 517/517 pass.
- [x] TypeScript check passes; production build succeeds.
- [x] SQL tests: 34/34 pass, including `hope_user_permission_management` and `s2_dba_03_validation_constraints` in empty isolated databases.
- [x] Concurrency scripts: 5/5 pass.
- [x] `scripts/backup-restore-test.sh`: pass.
- [x] Final local smoke checks: role-specific module access, read-only Product access and live search, mobile HR/Sales/Reports, and all seven report endpoints.
- [ ] Full release walkthrough and team sign-off.

Details: `docs/s4-dba-06-rebuild-backup-and-restore.md`.

### Review and merge

- [ ] Each member opens new PRs for their own role's branches (earlier PRs were closed unmerged and archived because they were opened too early). Each PR targets `setup/initial-project-structure`, contains only its task, and is reviewed by a teammate.
- [ ] Merge order is followed (see below). After each merge, the next stacked PR shows only its own task.
- [ ] Laurence's open Tester PRs are reviewed: S1-TST-04/05/06 (#195–#197) and S2-TST-01…06 (#199–#204).
- [ ] Laurence completes S3-TST-01…06 and S4-TST-01…06 (not started), including S4-TST-06 final test sign-off.
- [ ] UI/UX final pass on the built screens (S3-UIX-05, S4-UIX-05) recorded.
- [ ] Peer evaluations collected through the approved private process (S4-SM-04).
- [ ] Team working agreement (`docs/team-working-agreement.md`) formally adopted by the team; it is still marked as pending team review.

### Hosted environment

- [ ] Backup of the hosted Supabase project taken (Free plan has no managed backups).
- [ ] Remaining migrations applied with `scripts/db-push.sh` (hosted project currently ends at `20261122134849`).
- [ ] Deployed app confirmed to use that Supabase project; environment variables set; no secrets in the repository.
- [ ] Superadmin, Admin and User demo accounts provisioned (procedure in `supabase/README.md`); passwords kept outside the repository.
- [ ] Recovery and first-password emails checked against a real mailbox.
- [ ] Google sign-in: either configured with a Google OAuth client, or left disabled (the button shows as disabled until it is configured).

## Merge order

1. **DB migrations:** `s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then `s3/dba-01` … `s3/dba-06` and `s4/dba-01` … `s4/dba-06`.
2. **Sprint 1–2 follow-ups:** the remaining `s1/*` and `s2/*` Developer, DB Admin and Scrum Master follow-up branches (for example `s1/dev-03`, `s1/dev-04`, `s1/dev-05`, `s1/dev-07`, `s1/dev-08`, `s2/dev-01`, `s2/dev-03`, `s2/dev-04`, `s2/dev-06`, `s2/dev-07`, `s2/sm-04`, `s2/sm-05`).
3. **Developer stack, one at a time:** `s3/dev-01` → `s3/dev-02` → … → `s3/dev-08` → `s4/dev-01` → `s4/dev-02` → `s4/dev-03` → `s4/dev-06` and `s4/dev-07`; then `s4/dev-04` → `s4/dev-05`; then `s4/dev-08`.
4. **UI/UX and Scrum Master documents:** any time.
5. **Tester PRs:** after a teammate's review of Laurence's results.

The merge order is not the same as the migration timestamp order (for example, `s1/dba-03` adds `20261208120000`, and S3-DBA-06's `20261129165339` sorts between S4-DEV-01 and S4-DBA-02). A fresh rebuild always applies files by timestamp, which is what the 2026-12-08 rebuild tested. For the hosted project, apply the migrations once, after all migration PRs are merged, so they also run in timestamp order.

## Demo script (Student Guide §4.3)

Run on the local stack after `npx supabase db reset`, or on the hosted project once it is upgraded. All demo data is synthetic. Keep passwords out of this file. Record a result for a step only after it has been run.

### Accounts and setup

1. On the landing page, **Register** a new account. Show that it is created as a **User** in **Pending** state and cannot sign in yet.
2. Sign in as **Superadmin**. The header shows the signed-in user. The dashboard shows live counts (Active Customers, Active Products, Open Orders, Revenue and more) and Quick Actions for every module.
3. Open **User Management** (`/erp/users`). Approve the new account. Open **Rights**: switch on the Customer module with no actions ticked (read-only), switch on Reports and tick only *Top Customers*. Leave the other modules off.
   - Rights can only be set for **User** accounts. Admin and Superadmin rows have no Rights action.

### Superadmin / Admin (guide §4.3 row 1: deleted rows visible and shaded; Status and Stamp shown; Restore works; stamp changes after Add, Edit, Delete)

4. **Customers** (`/erp/modules/customer`): type in the search box and show the list filtering as you type. Show the **Active / Inactive / All** tabs with counts. Add a customer: the Stamp reads `CREATED <your account> YYYY-MM-DD H:MI AM`. Edit it (`EDITED …`), **Delete** it (row stays visible and shaded, `DELETED …`), then **Restore** it (`RESTORED …`).
5. **Products** (`/erp/modules/product`): open a product's **Price History**. Show the tabs, add a price row, delete it and restore it.
6. **Human Resources** (`/erp/modules/human-resources`):
   - Employees list with the guide's columns. Switch to **All** and find **Q9006 (Demo Six)**: separated on 2021-06-30 *and* deleted, shown shaded. Its Edit action is not available because deleted rows cannot be edited.
   - Open an active employee's **Job History**: rows are newest first. Add a row with an effective date and salary.
   - Try to save a separation date earlier than the hire date: it is refused.
7. **Sales** (`/erp/modules/sales`):
   - Search the list as you type. Switch to **All** and find **TR000125**: a deleted sale, shown shaded, with total **0.00** (its lines and payment were deleted first).
   - Open **TR000075** (2011-02-01). Its NB0005 line shows the unit price in force on the sale date (1184.72 from Price History), not "Price unavailable", and the total equals the sum of the lines.
   - **New Sale**: the transaction number is assigned automatically; pick an active customer and salesperson, add lines and show each unit price is the price in force on the sale date.
8. **Payments and balances**: on the new sale, record a payment (OR No., date, amount). Show *balance = total − payments*. Open **Customer balances** (`/erp/modules/sales/customer-balances`).
9. **Delete and restore a sale**: delete the new sale's payment and lines, then the sale (a sale cannot be deleted while it has active lines or payments). Its total becomes 0.00. Restore it.
10. **Reports** (`/erp/modules/reports`): open all seven — Top Customers, Product Master List, Top Products, Active Employees, All Employees, Employee Job History, Top Sales. For the Top reports set From/To dates and Top N. Use **Print** and **Save as PDF**: the output has no sidebar or header.
11. **Audit log and settings** (`/erp/settings`, `/erp/settings/audit-log`, Superadmin only): filter by user, action, table and date; entries name the real signed-in user.
12. Sign in as **Admin**: all modules are available; Superadmin accounts are not listed in User Management; other Admins show "—" in Actions; the Settings page and audit log are refused.

### User (guide §4.3 row 2: no deleted rows, no Status or Stamp; only permitted modules and buttons; blocked users cannot sign in)

13. Sign in as the approved User. Only Customer and Reports appear. Customer is read-only (no Add, Edit or Delete buttons); there are no deleted rows, no Status or Stamp columns and no status tabs. Only the Top Customers report opens. Quick Actions without a right are greyed out.
14. Open a Sales URL directly (for example `/erp/modules/sales`): the server refuses it.
15. As Superadmin, **Block** the User. Show the User can no longer sign in.

### Anyone (guide §4.3 row 3: totals equal their lines; reports agree; no missing references)

16. Pick a sale and add up its lines: the sum equals the total shown. A deleted sale (TR000125) totals 0.00.
17. For the same date range and a Top N that covers every row, the Top Customers, Top Products and Top Sales totals are equal. Sales with no amount do not appear.
18. Try to create a sale for a deleted customer or employee, or a line for a deleted product: it is refused.

## Fallbacks

- **Hosted project not upgraded yet:** run the demo on the local stack (`npx supabase start`, `npx supabase db reset`) and say so.
- **Email not delivered:** do not bypass account controls; use accounts that were set up beforehand.
- **Print/PDF unavailable in the demo browser:** show the on-screen report and note the browser limitation.
- **Google sign-in not configured:** the button shows as disabled; use email and password.
