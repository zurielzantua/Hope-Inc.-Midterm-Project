# Sprint 4 Release Checklist and Demo Script

Issue: [#84 — Release checklist and demo script](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/84)
Owner: Scrum Master · Zuriel
State: **Draft — not release approval**
Snapshot: 2026-12-02 (demo script and merge order revised 2026-12-07)

**GitHub check (2026-12-02):** Issue #84 remains open; all 30 Sprint 4 issues remain open, and no S4 task PR was found. Local test and non-GitHub platform observations below retain their recorded dates and were not rerun or refreshed in this documentation update.

## 2026-12-05 publication update

The S4 task branches are now published for owner review: Developer #228–#235, DBA #206/#236–#240, UI/UX #241–#244, and Scrum Master #103/#96/#84. None is merged.

Validation on the published heads:
- S4 task suites passed per branch: 7/14/21/13/14/24/26/4.
- Builds passed on S4-DEV-01, DEV-05, DEV-07 and DEV-08.
- DBA: fresh 33-migration PostgreSQL 17.11 replay; S3-DBA-01–06 and S4-DBA-01–05 SQL regressions passed; S4-DBA-05 concurrency and migration-lock scripts passed.
- S3 stack validation used by S4-DEV-01: 68/68 `s3-dev*` tests and a passing build.

The release decision below is unchanged: **NOT READY**. No S4 task PR is merged; Tester evidence, S4-UIX-05 actual-screen review, hosted Supabase/Auth/RLS verification, deployment identity, SMTP delivery and owner approvals remain open gates.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 update above is no longer accurate:

- The S4 task PRs it lists (Developer #228–#235, DBA #206 and #236–#240, UI/UX #241–#244, Scrum Master #245–#247) were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason.
- `setup/initial-project-structure` is still at `6f229eb`, which contains Sprints 1–2 only. No Sprint 3 or Sprint 4 task is merged, so merged S3/S4 velocity remains 0.
- On 2026-12-07 the task branches began to be re-published as new PRs to `setup/initial-project-structure`. S3-DEV-01 #198 is still open. The UI/UX PRs are #252–#259, #261 and #262. The Developer, DBA and Scrum Master PRs are being opened in the same pass, so use the GitHub PR list for their current numbers. None is reviewed or merged.
- The 2026-12-07 finalization pass compared the build with the Student Guide and found the gaps below. Each one is being fixed on its owning task branch. None is merged, and none is claimed as verified here:
  - The base migration omits the `2011-02-01` NB0005 price row from the reference data, so 26 NB0005 sale lines have no unit price. They show "Price unavailable", drop out of the Top reports and cannot take payments. Fix: S4-DBA-01, PR #265 (new forward-only migration).
  - Business writes run through the service-role client, so stamps and `audit_log.action_by` record `system:service_role` instead of the signed-in user (guide §2.3, §4.3). Database side: S1-DBA-06, PR #260. App wiring: S4-DEV-08.
  - Lists use a status drop-down instead of the Admin-only Active / Inactive / All tabs with counts (guide Fig. 9). Fixes: S2-DEV-01, S2-DEV-04, S3-DEV-01, S3-DEV-02, S3-DEV-03, S4-DEV-01.
  - The dashboard has no live stat cards or Quick Actions, and a Superadmin/Admin without rights rows sees "No modules assigned" (guide §1.2, §3.2). Fix: S1-DEV-08.
  - Sales routes mix the `[transno]` and `[transactionNo]` dynamic segments. Fix: consolidate on `[transactionNo]` in S4-DEV-01.
  - Printed reports include the sidebar and header. Fix: print styles in S4-DEV-04.
- This correction records GitHub and branch state only. It does not record a meeting, review, approval, merge or new test run.

## Evidence available for this draft

- Local preview branch: `test/sprint4-integration`, HEAD `9be7a60a9d8634f0279051084ae3a8767201f90e`. Its worktree now has an uncommitted overlay of the S3/S4 DBA migrations, seeds, tests and docs plus the S4-DEV-02 effective-price error fix; it remains local-only and is not a publishable branch.
- The existing local validation record dated 2026-11-30 reports `node --test tests/*.test.mjs`: 343 passed, 0 failed, and `npm run build` passed, including TypeScript. The build emitted the existing React 18 / Next.js 16 deprecation warning; the record says `npm test` is not defined in `package.json`. These checks were not rerun for this update.
- The 2026-12-02 GitHub PR listing found no S4 task PRs. Local task commits are not published PRs.
- A fresh disposable PostgreSQL 17.11 replay applied all 33 migrations (22 S1/S2 plus 11 S3/S4) and the synthetic seed. The separate empty-schema S2-DBA-03 test passed; all 17 populated SQL regression scripts passed, then passed again after restore. Four concurrency checks passed on the source DB and four on the restored DB, including the S4-DBA-05 `NOWAIT` migration-lock gate. The archive was 169,421 bytes, SHA-256 `dc0f557be5ac865c9a287adf1c353e70828294a48b6d80201d5c56a81bffac7c`; the restore helper reported matching core-table counts. These include synthetic fixtures. The local harness uses Auth/JWT compatibility shims and is not hosted Supabase Auth, PostgREST, or RLS verification.
- The S4-DBA-01 migration snapshots the effective price on SalesDetail. Existing lines with no eligible historical price remain NULL; new active lines without a price are rejected. S4-DBA-02 rejects legacy NULL/nonpositive payment amounts before adding the required-positive constraint. S4-DBA-03 asserts direct-execution denial for all three report RPCs.
- The separate report-adapter test suite passed 7/7. Figma PNG boards for S4-UIX-01–04 are placed in the existing shared file; UIX-02/03/04 share one page due the Starter three-page cap. Elish's editor invite is sent but awaits acceptance. UIX-05 usability and actual hosted auth/permission checks remain outstanding.
- Student Guide §4.2 requires Payment to display OR No., date, amount, linked Sale, and `balance = total − payments`.

## Release checklist

### Ownership, issues and PRs

- [ ] Zuriel verifies the Sprint 3 handoff and completes S4-SM-02 #96 using actual impediments and task states.
- [ ] Each owner reviews their exact branch and has one open task PR linked to the matching issue. The 2026-12-05 PRs #205–#251 were closed unmerged; check the current re-published PRs.
- [ ] PR base is `setup/initial-project-structure`; task diff contains only its assigned issue; required independent reviews and current checks pass.
- [ ] Scrum Master verifies required predecessor PRs and merges in dependency order; do not merge from this checklist.
- [ ] Laurence independently executes S4-TST-01–06 (#92, #85, #82, #81, #76, #75) and publishes actual evidence. No Tester result is presumed.

### Application and data

- [ ] README/setup and environment instructions match the tested commit; secrets and test credentials remain outside the repository.
- [ ] Disposable test data contains synthetic Customers, Products with effective-dated prices, Employees, Sales, SaleDetails, Payments and audit entries. Do not seed shared production data.
- [ ] Fresh database replay and Sprint 2/3 upgrade pass; constraints, views, RPCs, privileges and RLS are checked against the actual ordered migrations.
- [ ] Hosted Supabase project is matched to the Vercel deployment; migration inventory and role behavior are verified before any hosted migration.
- [ ] A recovery point and restore procedure are available before a production migration. DBA-06 currently proves only a local disposable backup/restore.
- [ ] Sales, Payments, Reports and Audit operate in an authorized isolated environment; Admin/Superadmin payment restrictions and Superadmin-only audit access are checked through direct requests as well as navigation.
- [ ] First-password invitation, reset email delivery, callbacks, expiry/reuse rejection and subsequent login are freshly verified with authorized test accounts; earlier fixes alone are not proof.
- [ ] Vercel production commit, environment, Supabase project and module/rights visibility are confirmed. A passing preview build is not production verification.
- [ ] Finalization fixes are merged and verified: NB0005 price row (S4-DBA-01), audit actor attribution (S1-DBA-06 + S4-DEV-08), Admin status tabs with counts (S2-DEV-01, S2-DEV-04, S3-DEV-01–03, S4-DEV-01), dashboard live stats, Quick Actions and the Superadmin/Admin role model (S1-DEV-08), sales routes consolidated on `[transactionNo]` (S4-DEV-01), and report print styles (S4-DEV-04).

### Release decision

**Current decision (2026-12-07): NOT READY for production/demo sign-off.** The DBA and Developer work is now committed on its task branches, but no S3 or S4 task PR is merged, and all S3/S4 issues remain open. The finalization fixes listed above are not merged. Hosted Supabase Auth/PostgREST/RLS, the Vercel project match, SMTP delivery, actual-screen UIX-05 review, Tester evidence, and owner PR reviews remain unverified or outstanding.

## Merge order (as of 2026-12-07)

No PR is merged; this is the order to merge in once real teammates have approved each PR. PR numbers change as branches are re-published, so the order is given by task. Check the GitHub PR list for each task's current open PR. Every PR targets `setup/initial-project-structure`. After each merge, the next stacked PR's diff should shrink to its own task.

Migrations replay by filename timestamp on a fresh rebuild. The order below keeps the merge order close to timestamp order. S1-DBA-06 (`20261207090000`) and the S4-DBA-01 NB0005 fix (`20261207100000`) are the newest migrations. Any hosted application of migrations stays a DB Admin decision.

1. **Sprint 1–2 follow-ups (base: integration):** S1-DEV-04 verified recovery link; S1-DBA-06 audit actor; S1-DEV-08 dashboard and role model; the S2-DEV-03 and S2-DEV-06 follow-up fixes; the S2-DEV-01 and S2-DEV-04 status-tab fixes; S2-SM-04 (#264), then S2-SM-05 (#267).
2. **Sprint 3 database:** S3-DBA-01 → S3-DBA-02 → S3-DBA-03 → S3-DBA-04 (migrations `20261125105453` … `20261125132913`), then S3-DBA-05 seed data.
3. **Sprint 3 Developer stack, one at a time:** S3-DEV-01 (#198) → S3-DEV-02 → S3-DEV-03 → S3-DEV-04 → S3-DEV-05 → S3-DEV-06 → S3-DEV-07 → S3-DEV-08. Each branch is stacked on the previous one.
4. **Sales foundation:** S4-DBA-01 (#265) → S4-DEV-01 (stacked on S3-DEV-08; migration `20261125154500`) → S3-DBA-06 (`20261129165339`, which sorts after S4-DEV-01).
5. **Sales database contracts:** S4-DBA-02 → S4-DBA-03 → S4-DBA-04 → S4-DBA-05 (`20261129233000` … `20261129235500`).
6. **Sprint 4 Developer stack:** S4-DEV-02 → S4-DEV-03 → S4-DEV-06 and S4-DEV-07 (both stacked on S4-DEV-03); S4-DEV-04 → S4-DEV-05 (branched from S4-DEV-01); S4-DEV-08 after S4-DBA-04 and S1-DBA-06.
7. **Final database review:** S4-DBA-06, after every migration above is merged and the rebuild and backup are re-run.
8. **Design and Scrum Master documents:** S3-UIX-01…04, then S3-UIX-05 (stacked on S3-UIX-04); S4-UIX-01…04, then S4-UIX-05 (stacked on S4-UIX-04); S3-SM-01…05; S4-SM-01…05. These are docs-only and can merge at any point, but the SM reports should be refreshed after the code merges.
9. **Tester PRs:** Laurence owns these. Merge them only after Laurence's actual results and a teammate's review.

## Role walkthrough (Student Guide §4.3)

Use an authorized, isolated environment with synthetic data: a local `supabase db reset` with the seed, or an approved preview. Do not use shared production records. Credentials stay outside this file. Run the walkthrough once for each role. Record a result for a step only after it has actually been run. Until then, each step is a checklist item, not a passed test.

### Setup (as Superadmin)

1. Register a new account on the sign-in page (Register tab). Confirm it starts as **User** and cannot sign in until approved.
2. Sign in as Superadmin. Open `/erp` and confirm the dashboard shows live counts (active customers, active products, open orders, revenue) and Quick Actions. This depends on S1-DEV-08.
3. Open `/erp/users`. Approve the new account, then assign it a limited set of rights, e.g. Customer view/add and Sales view only. Create or prepare an **Admin** account.

### Superadmin, then Admin (guide §4.3, row 1)

4. **Customers, Products, Price History** (`/erp/modules/customer`, `/erp/modules/product`, `…/price-history`). Add, edit and delete a record. Confirm that:
   - deleted rows stay visible and shaded;
   - the Status and Stamp columns appear;
   - Active / Inactive / All tabs show counts (Fig. 9);
   - Restore works;
   - the stamp changes after each Add, Edit and Delete and names the signed-in user, not `system:service_role` (S1-DBA-06 + S4-DEV-08).
5. **Human Resources** (`/erp/modules/human-resources`): Employees, Jobs, Departments, then an employee's profile and Job History. Add a history row (effective date, salary). Confirm a separation date before the hire date is rejected (S3-DBA-02).
6. **Sales** (`/erp/modules/sales`, `/erp/modules/sales/new`, `/erp/modules/sales/[transactionNo]/details`). Create a sale with an auto-numbered Transaction No., an active customer and an active employee. Add lines, and confirm the unit price is the one effective on the sale date. Open an NB0005 sale from TR000075–TR000124 and confirm it shows a price rather than "Price unavailable" (S4-DBA-01 NB0005 fix).
7. **Payments and balances** (`/erp/modules/sales/[transactionNo]/payments`, `/erp/modules/sales/customer-balances`). Record an OR No., date and amount. Confirm balance = total − active payments. Payments stay manager-only because the 36-right catalogue has no payment right.
8. **Reports** (`/erp/modules/reports`). Open all seven reports: Product Master List, Active Employees, All Employees, Employee Job History, Top Customers, Top Products and Top Sales. Use the From/To range and Top N. Use **Print** and **Save as PDF**, and confirm the output has no sidebar or header (S4-DEV-04 print styles).
9. **Soft delete and restore**: delete a sale that has lines and payments, and confirm the delete rules and that its total becomes 0.00. Then restore it.
10. **Audit log** (`/erp/settings/audit-log`, **Superadmin only**). Filter by actor, action, table and date. Confirm entries name the real user. As Admin, confirm the audit log is refused.
11. **Admin limits:** signed in as Admin, confirm that Superadmin accounts are not listed and cannot be changed in `/erp/users`, and that every module is still manageable (guide §1.2).

### User (guide §4.3, row 2)

12. Sign in as the approved User. Confirm that:
    - only the granted modules and buttons appear;
    - Quick Actions without a right are greyed out;
    - there are no deleted rows, no Status or Stamp columns and no status tabs.
13. Call an API the User has no right for directly, e.g. a sales or report endpoint. Confirm the server refuses it, rather than the button only being hidden.
14. As Superadmin, block the User. Confirm the blocked account cannot sign in.

### Anyone (guide §4.3, row 3)

15. Confirm that each sale total equals the sum of its active lines, and that a deleted sale totals 0.00.
16. Confirm the reports agree with each other, e.g. Top Sales against the Sales list totals.
17. Confirm a sale cannot reference a missing customer, employee or product.

## Fallbacks

- **Hosted environment unavailable:** show the local preview only as an engineering preview, identify the exact missing hosted checks, and do not claim production readiness.
- **No safe demo fixture:** use a disposable local database with deterministic synthetic data or postpone data mutation. Never create demonstration data in production.
- **Email delivery unavailable:** do not bypass account controls or claim setup/reset success; use only a pre-approved authorized account after the normal setup process has been verified.
- **Print/PDF unavailable in the demo browser:** show the on-screen read-only report and record the browser limitation; do not represent the unavailable export as tested.

## Open human gates

- **Zuriel:** reconcile S3-SM-05 #104 handoff, complete S4-SM-02 from actual evidence, and confirm the merge sequence.
- **Gabriel:** review/publish Developer issue branches and complete hosted-auth / deployment verification with authorized test accounts.
- **Marco:** review/publish DBA task branches, confirm hosted migration state and recovery authorization; do not apply migrations without approval.
- **Elish:** accept the pending editor invitation, review the S4-UIX-01–04 PNG image layers in the shared Figma file, and conduct S4-UIX-05 against actual built screens. The Team Starter page cap required UIX-02/03/04 to share one page; their image layers remain separate.
- **Laurence:** own and publish all six S4 Tester deliverables and disposition actual defects.
