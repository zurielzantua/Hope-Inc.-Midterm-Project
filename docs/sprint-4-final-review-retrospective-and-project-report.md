# S4-SM-05 Final Review, Retrospective and Project Report

- **Issue:** [#74 — Final review, retrospective and project report](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/74)
- **Owner:** Scrum Master · Zuriel
- **Last updated:** 2026-12-08
- **State:** The HOPE ERP application is feature-complete on its task branches and passes the full local rebuild and test suite. Sprint 3–4 work is not yet merged into `setup/initial-project-structure`, the Tester's Sprint 3–4 tasks have not started, and peer evaluations have not been collected, so the project is **not yet signed off**.

## 1. What was built

HOPE ERP is a Next.js + Supabase web application covering the six modules of the Student Guide (§1.1), with three roles (§1.2):

| Module | Sprint | Main features |
|---|---|---|
| User Management | 1 | Register (pending until approved), sign in/out, first-password setup, password reset, block/unblock, Admin and Superadmin roles, last-Superadmin guard. Rights dialog: switch modules on per User and tick action rights from the 36-right catalogue; rights apply to User accounts only. Superadmin-only Settings page and audit log viewer. Google sign-in wired (disabled until Google credentials are configured). |
| Customers | 2 | List with search as you type, add/edit, Delete and Restore, Admin-only Active / Inactive / All tabs with counts. |
| Products | 2 | As Customers, plus Price History (add, edit, delete, restore, status tabs) and the current price as of a date. |
| Human Resources | 3 | Departments, Jobs, Employees (separation date never before hire date), Job History by effective date (newest first), employee profile and timeline. Salary and Job History need `view_job_history`; birth date is Admin/Superadmin only. |
| Sales | 4 | Sales list, New Sale with automatic transaction number, Sale Details priced as of the sale date, Payments (OR No., date, amount) with *balance = total − payments*, customer balances, delete/restore with child-record rules. |
| Reports | 4 | The seven §3.7 reports with per-report rights, From/To dates and Top N, Print and Save as PDF. Top reports skip sales with no amount, so Top Customers, Top Products and Top Sales agree. |

Across all modules: every row has Status and Stamp (§2.3); stamps read `CREATED/EDITED/DELETED/RESTORED <signed-in user> YYYY-MM-DD H:MI AM`; Users see only active rows without Status or Stamp; every page and API route checks the role, module access and action right on the server; the header shows the signed-in user.

## 2. Delivery by sprint (planned 30 tasks per sprint)

| Sprint | Merged into `setup/initial-project-structure` | Complete on task branches, not merged | Not started |
|---|---|---|---|
| 1 | All Developer, DB Admin, UI/UX and Scrum Master tasks; S1-TST-01…03 | Follow-up fixes on several `s1/*` branches; S1-TST-04/05/06 (PRs #195–#197, open, not reviewed) | — |
| 2 | 22 of 30 (Developer 8, DB Admin 6, UI/UX 5, Scrum Master 3) | S2-SM-04, S2-SM-05, follow-up fixes; S2-TST-01…06 (PRs #199–#204, open, not reviewed) | — |
| 3 | 0 | Developer 8, DB Admin 6, UI/UX 4 (+ UIX-05 handled separately), Scrum Master 5 | S3-TST-01…06 |
| 4 | 0 | Developer 8, DB Admin 6, UI/UX 4 (+ UIX-05 handled separately), Scrum Master 5 (S4-SM-04 template only) | S4-TST-01…06 |

All Sprint 1–4 task branches are on GitHub. PRs opened earlier for the Sprint 2–4 branches were closed unmerged and archived because they were opened before the work was ready for review. Each team member now opens new PRs for their own role's branches, and a teammate reviews each one, in this order:

1. DB migrations: `s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then the Sprint 3 and Sprint 4 DBA branches.
2. Sprint 1–2 follow-ups.
3. Developer stack: `s3/dev-01` → … → `s3/dev-08` → `s4/dev-01` → `s4/dev-02` → `s4/dev-03` → `s4/dev-06` / `s4/dev-07`; `s4/dev-04` → `s4/dev-05`; `s4/dev-08`.
4. UI/UX and Scrum Master documents at any time.

## 3. Verification (2026-12-08)

Full local rebuild of all Sprint 1–4 work with Supabase CLI 3.0.0 on Docker:

| Check | Result |
|---|---|
| Migrations + seed (`supabase db reset`) | 43 migrations and the seed applied cleanly |
| Unit tests | 517/517 pass |
| TypeScript check | Pass |
| Production build | Succeeds |
| SQL tests | 34/34 pass (including `hope_user_permission_management` and `s2_dba_03_validation_constraints` in empty isolated databases) |
| Concurrency scripts | 5/5 pass |
| Backup and restore script | Pass |
| Final local smoke checks | Authenticated module access, read-only Product access and live search, mobile HR/Sales/Reports and all seven report endpoints verified. |

These are engineering checks. They do not replace the Tester's acceptance tests.

## 4. Fixes from the final review against the Student Guide

Each fix is a commit on its owning task branch:

- One stamp format for every table (S1-DBA-06, new migration `20261208110000`; existing stamps converted).
- Module access separate from action rights, so a User can open a module read-only (S1-DBA-03 `20261208120000`, S1-DEV-07 `20261208120100`, S1-DEV-08).
- Rights managed for User accounts only (S1-DEV-07 `20261208140000`).
- Top reports skip sales with no amount (S4-DBA-03 `20261208130000`).
- Demo deleted sale TR000125 (S4-DBA-05 seed); the missing NB0005 price for TR000075–TR000124 restored (S4-DBA-01).
- Deleted HR rows cannot be edited (S3-DEV-01/02/04/06/08).
- Search as you type, "Delete" labels, Price History tabs and restore, employee list columns per the guide, Job History newest first, Sales list / New Sale / Sale Details per the guide, reports per §3.7.
- Superadmin-only Settings page, signed-in user in the header, Google sign-in wiring, the Rights dialog behaviour, and removal of a Supabase `getSession` warning.

## 5. Decisions recorded

- **Supabase CLI v3 transactions.** CLI v3 no longer wraps migrations in a transaction, so files with a top-level `LOCK TABLE` now start with `BEGIN;` and end with `COMMIT;`. Four already-pushed DBA tasks received this wrap (S2-DBA-04 `20261122081413`, S3-DBA-04 `20261125132913`, S4-DBA-01 `20261125153010` and `20261207100000`, S4-DBA-05 `20261129235500`). The change does not alter behaviour, and the hosted migration history is keyed by version, so the already-applied S2-DBA-04 file will not run again. All other changes are new migrations. Details: `docs/s4-dba-06-rebuild-backup-and-restore.md`.
- **Sale line prices are stored.** Each Sale Detail keeps the unit price in force on the sale date, so correcting Price History later does not change past sales. This is a deliberate exception to the guide's "derived data is not stored" rule.
- **Payments are Admin/Superadmin only.** The 36-right catalogue has no payment right, and the catalogue was kept at exactly 36.
- **Password reset uses Supabase Auth's recovery link.** The S1-DBA-04 `password_reset_token` table is kept but not used; see `supabase/README.md` (S1-DEV-04 section).

## 6. Open before sign-off

| Item | Owner | Placeholder / status |
|---|---|---|
| Open, review and merge the PRs in the agreed order | Each role owner; Zuriel coordinates | Not started |
| Back up the hosted Supabase project and apply the remaining migrations with `scripts/db-push.sh` (hosted currently ends at `20261122134849`) | Marco | Not started |
| Review Laurence's open PRs (S1-TST-04/05/06, S2-TST-01…06) | Teammate reviewers | Open, not reviewed |
| S3-TST-01…06 and S4-TST-01…06, including S4-TST-06 final test sign-off | Laurence | _Results to be filled by the Tester_ |
| UI/UX final pass on the built screens (S3-UIX-05, S4-UIX-05) | Elish | Handled separately |
| Peer evaluations (S4-SM-04) | Zuriel | _Not collected; receipt status to be filled_ |
| Formal adoption of the team working agreement (`docs/team-working-agreement.md`, still "Pending Team Review") | Whole team | _Adoption date and decision to be filled_ |
| Email delivery (first password, reset) against a real mailbox; Google OAuth credentials if Google sign-in is to be enabled | Gabriel | Not checked |
| Full release walkthrough and sign-off | Team | Pending |

## 7. Sprint 4 review

> **To be filled by the team:** review date, attendees, what was demonstrated (see the demo script in `docs/sprint-4-release-checklist-and-demo-script.md`), feedback received.

## 8. Retrospective

No final retrospective meeting is recorded, so no team conclusions are written here.

> **To be filled by the team:** what went well, what to improve, agreed actions.

Observations from the project record (Scrum Master, not meeting outcomes):

- Sprint 1 and 2 work was reviewed and merged during the sprints; Sprint 3 and 4 work was finished on branches but not merged, which left a long review queue at the end.
- PRs were opened before the work was ready and had to be closed and opened again.
- Building the Developer work as one stack of branches kept each diff small but requires strict merge order.
- Testing lagged behind development in every sprint; Sprint 3 and 4 testing has not started.
- Re-checking the build against the Student Guide near the end found several mismatches (stamp format, module access, report totals) that earlier reviews had missed.

## 9. Release decision

> **To be filled by the Scrum Master after the items in section 6 are done:** release decision, date, and who agreed.
