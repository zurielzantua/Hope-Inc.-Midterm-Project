# Sprint 4 Release Checklist and Demo Script

Issue: [#84 — Release checklist and demo script](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/84)
Owner: Scrum Master · Zuriel
State: **Draft — local preview only; not release approval**
Snapshot: 2026-12-02

**GitHub check (2026-12-02):** Issue #84 remains open; all 30 Sprint 4 issues remain open, and no S4 task PR was found. Local test and non-GitHub platform observations below retain their recorded dates and were not rerun or refreshed in this documentation update.

## 2026-12-05 publication update

The S4 task branches are now published for owner review: Developer #228–#235, DBA #206/#236–#240, UI/UX #241–#244, and Scrum Master #103/#96/#84. None is merged.

Validation on the published heads:
- S4 task suites passed per branch: 7/14/21/13/14/24/26/4.
- Builds passed on S4-DEV-01, DEV-05, DEV-07 and DEV-08.
- DBA: fresh 33-migration PostgreSQL 17.11 replay; S3-DBA-01–06 and S4-DBA-01–05 SQL regressions passed; S4-DBA-05 concurrency and migration-lock scripts passed.
- S3 stack validation used by S4-DEV-01: 68/68 `s3-dev*` tests and a passing build.

The release decision below is unchanged: **NOT READY**. No S4 task PR is merged; Tester evidence, S4-UIX-05 actual-screen review, hosted Supabase/Auth/RLS verification, deployment identity, SMTP delivery and owner approvals remain open gates.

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
- [ ] Each owner reviews their exact branch and opens one task PR linked to the matching issue; no S4 PR currently exists in GitHub.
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

### Release decision

**Current decision: NOT READY for production/demo sign-off.** The recorded combined local validation includes the Developer preview and DBA migration drafts, but those DBA files and the S4-DEV-02 fix are an uncommitted overlay rather than task commits. No S4 task PR exists, and all S4 issues remain open. Hosted Supabase Auth/PostgREST/RLS, the Vercel project match, SMTP delivery, actual-screen UIX-05 review, Tester evidence, and owner PR reviews remain unverified or outstanding.

## Live demonstration sequence

Use an authorized isolated deployment with synthetic fixtures. Do not use shared production records as demonstration fixtures. Confirm test accounts and credentials with the owners before the session; never place passwords, invitation tokens or service-role secrets in this file.

1. **Access and role context.** Sign in using the approved Admin/Superadmin and User test accounts. Show only the modules and actions each account is actually assigned. If authentication/email setup has not been reverified, do not claim the password setup/reset flow is release-ready.
2. **Sales list and header** — `/erp/modules/sales`, `/erp/modules/sales/new` (#99). Search an existing Sale; create a header using an eligible Customer, Employee and Sales Date. Show the generated, non-editable Transaction No. and server-managed Status/Stamp.
3. **Sale Details** — `/erp/modules/sales/[transactionNo]/details` (#93). Add a Product line and Quantity. Confirm unit price is selected from Price History effective on the Sale Date, future prices are excluded, line and Sale totals update, and missing price/invalid quantity is rejected.
4. **Payments and balances** — `/erp/modules/sales/[transactionNo]/payments`, `/erp/modules/sales/customer-balances` (#90, #86). As Admin/Superadmin, record a unique OR No., Payment Date and positive Amount. Show `Sale Total − active Payments = Remaining Balance`; show that an inactive Sale or unpriced total cannot accept a new Payment. As User, verify Payment data is unavailable.
5. **Reports** — `/erp/modules/reports` (#89, #87). Open Product Master List, Active Employees, All Employees, Employee Job History, Top Customers, Top Products and Top Sales. Demonstrate per-report rights, date/Top N filters and Print / Save as PDF. Employee Job History requires both its report right and HR `view_job_history`; do not expose salary otherwise.
6. **Audit** — `/erp/settings/audit-log` (#77). As Superadmin, filter by actor, action, table, record key and Manila date range. Confirm the view contains summary fields only and no old/new record payloads. Verify direct access is denied to other roles.
7. **Delete/restore and integrity.** In a disposable fixture, demonstrate Sale/line soft-delete, manager-only restore and protection from deleting a parent with active children. Keep this step out of production data.
8. **Close with evidence.** Show the deployed commit, current checks, migration/backup evidence and Tester result references only if those artifacts exist and are verified. Read unresolved items from the checklist as open gates, not as passed claims.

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
