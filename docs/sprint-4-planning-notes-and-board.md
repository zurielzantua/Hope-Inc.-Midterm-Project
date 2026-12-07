# Sprint 4 Planning Notes and Board

Issue: [#103 — Sprint 4 planning notes and board](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/103)
Planning snapshot: 2026-12-02
Sprint length: 10 working days; task day targets follow the revised Sprint Task Plan.

**GitHub check (2026-12-02):** Issue #103 remains open; all 30 Sprint 4 issues remain open, and no S4 task PR was found. The Sprint 3 handoff issue #104 also remains open. Non-GitHub and test observations below retain their recorded dates and were not refreshed for this update.

## 2026-12-05 publication update

The Sprint 4 task branches have now been published for owner review. This dated update supersedes the 2026-12-02 "no S4 PR" state below; the earlier snapshot is preserved as history.

| Role | Published S4 task PRs | Merged |
|---|---|---:|
| Developer · Gabriel | #228–#235 (8) | 0 |
| DB Admin · Marco | #206, #236–#240 (6) | 0 |
| UI/UX · Elish | #241–#244 (4) | 0 |
| Scrum Master · Zuriel | #103, #96, #84 branches (3) | 0 |
| Tester · Laurence | None created here | 0 |

- S4-DEV-01 is stacked on `s3/dev-08`; S4-DEV-02/03/06/07, S4-DEV-04/05 and S4-DEV-08 use documented temporary bases until the S3 stack merges.
- Validation: S4 task suites passed per branch (7, 14, 21, 13, 14, 24, 26, 4 tests); builds passed on the S4-DEV-01, DEV-05, DEV-07 and DEV-08 branches. DBA checks passed on a fresh 33-migration PostgreSQL 17.11 replay, including the S4-DBA-05 concurrency and migration-lock scripts.
- Merged Sprint 4 velocity is still 0. Tester evidence, UIX-05, hosted Supabase/Auth/RLS and deployment confirmation remain external gates.

> **Draft:** S3-SM-05 #104 is still open, and I have not verified the final Sprint 3 handoff. This board is prepared from the published S4 issues, task plan and current local implementation evidence; Zuriel must reconcile it with the S3 handoff before treating S4 planning as finalized.

## Sprint goal

Deliver a database-backed Sales flow with effective-date product prices, payment balances, seven read-only reports, and a restricted Superadmin audit viewer. Rebuild and validate the database from migrations, exercise role and data-integrity rules, and prepare a real demonstration. Sprint acceptance remains dependent on Laurence's independent tests and the actual integration branch.

## Definition of done

- The task's acceptance criteria are met on its issue branch and reviewed by its owner.
- Database changes replay and upgrade in order on a disposable PostgreSQL/Supabase-compatible environment; hosted Supabase behavior is tracked separately.
- The current production build, relevant regression tests, permission checks and available database checks pass on the exact tested commits.
- The task PR targets `setup/initial-project-structure`, has a clean task-specific diff, and receives genuine teammate review.
- Human Tester evidence, hosted verification, migration application and deployment status are recorded as separate acceptance gates.

## Dependency and integration map

1. **Existing data foundation:** Customer/Product and Price History contracts from Sprint 2; Employee and Job History contracts from Sprint 3. Preserve their IDs, active/inactive rules and historical rows.
2. **Sales foundation:** DBA-01 snapshots the active Product price effective on the Sale date when a SalesDetail line is created, then calculates historical line and Sale totals from that stored snapshot. Existing lines without an eligible historical price remain explicitly unpriced. DEV-01 creates/searches headers using valid Customer and Employee references. DEV-02 follows DEV-01 and coordinates with DBA-01, Sprint 2's as-of-price query and UIX-01. The DEV-02 issue explicitly lists those prerequisites.
3. **Payment contract:** DBA-02 supplies transaction and Customer balance views. DEV-03 consumes the transaction balance contract; DEV-06 consumes the Customer balance contract. UIX-02 follows UIX-01 and the Student Guide §4.2 payment requirement. Payment access is Admin/Superadmin only until Payment-specific rights are defined.
4. **Reports:** DBA-03 provides the seven report query contracts using Customer, Product/Price History, Employee/Job History, Sales, SalesDetail and Payment data. DEV-04/05 consume those results. UIX-03 documents filters, result states and Print/Save as PDF behavior.
5. **Audit and lifecycle:** DBA-04 supplies the restricted audit query contract before DEV-08 consumes it. DBA-05 validates Sales child/deletion rules with DEV-02, DEV-03 and DEV-07. DBA-06 replays and verifies the complete migration set after these contracts stabilize.
6. **Quality and closure:** Tester issues remain Laurence's responsibility. UIX-05 requires built screens. SM-02 through SM-05 use actual issue, PR, review, test and release evidence; no planned event is evidence that it occurred.

## Official task board

| Day | Task | Issue | Owner | Deliverable | Main dependency / coordination |
|---:|---|---:|---|---|---|
| 1 | S4-SM-01 | #103 | Scrum Master · Zuriel | Planning notes and board | S3-SM-05 #104 and accepted Sprint 3 handoff |
| 2 | S4-DBA-01 | #102 | DB Admin · Marco | Sales totals and line amounts | Sprint 2 Product/Price History and SalesDetail schema |
| 2 | S4-UIX-01 | #101 | UI/UX · Elish | Sales list, header and line-item wireframes | S4-SM-01; Student Guide §3.6 |
| 3 | S4-DEV-01 | #99 | Developer · Gabriel | Sales list/search and New Sale header | Customer + Employee contracts; DBA-01; UIX-01 |
| 3 | S4-UIX-02 | #100 | UI/UX · Elish | Payment and balance wireframes | UIX-01; Student Guide §4.2 |
| 4 | S4-DBA-02 | #98 | DB Admin · Marco | Payment balance view | DBA-01; approved Payment access contract |
| 4 | S4-UIX-03 | #97 | UI/UX · Elish | Seven report screens and audit viewer | Guide §3.7; existing audit design |
| 5 | S4-DEV-02 | #93 | Developer · Gabriel | Sale Detail CRUD and as-of unit price | DEV-01; DBA-01; S2-DBA-02; UIX-01 |
| 5 | S4-DBA-03 | #95 | DB Admin · Marco | Seven report queries | Final report definitions and source-table contracts |
| 5 | S4-UIX-04 | #94 | UI/UX · Elish | High-fidelity mockups and handoff | UIX-01/02/03 |
| 5 | S4-TST-01 | #92 | Tester · Laurence | Sales and price-as-of test cases | DEV-01/02 and available test environment |
| 5 | S4-SM-02 | #96 | Scrum Master · Zuriel | Mid-sprint check and impediment log | Actual task/PR status and team updates |
| 6 | S4-DEV-03 | #90 | Developer · Gabriel | Payment recording | DBA-02; approved Admin/Superadmin-only access |
| 6 | S4-DEV-04 | #89 | Developer · Gabriel | Reports part 1 | DBA-03; Employee/Job History permissions |
| 6 | S4-DBA-04 | #91 | DB Admin · Marco | Filterable audit query | Existing audit schema and restricted viewer contract |
| 6 | S4-DEV-06 | #86 | Developer · Gabriel | Transaction and Customer balances | DBA-02 |
| 7 | S4-DEV-05 | #87 | Developer · Gabriel | Reports part 2 | DBA-03; date range and Top N contracts |
| 7 | S4-DBA-05 | #88 | DB Admin · Marco | Sales child/deletion rules | Sales, SalesDetail and Payment write paths |
| 7 | S4-TST-02 | #85 | Tester · Laurence | Payment and balance test cases | DEV-03/06 and DBA-02 |
| 8 | S4-DEV-07 | #83 | Developer · Gabriel | Sales soft delete and restore | DBA-05; Sale/Sale Detail rights |
| 8 | S4-TST-03 | #82 | Tester · Laurence | Seven report test cases | DEV-04/05 and DBA-03 |
| 8 | S4-TST-04 | #81 | Tester · Laurence | Registration-to-reports end-to-end cases | Stable integration and authorized test accounts |
| 8 | S4-SM-03 | #84 | Scrum Master · Zuriel | Release checklist and demo script | Actual feature and verification evidence |
| 9 | S4-DEV-08 | #77 | Developer · Gabriel | Superadmin audit viewer | DBA-04; audit authorization |
| 9 | S4-DBA-06 | #79 | DB Admin · Marco | Final database rebuild, backup and docs | All migration branches and disposable restore environment |
| 9 | S4-UIX-05 | #78 | UI/UX · Elish | Final consistency/usability pass | UIX-04 and built Sales/Reports/Payment/Audit screens |
| 9 | S4-TST-05 | #76 | Tester · Laurence | Full cross-sprint regression | Integrated feature set |
| 9 | S4-SM-04 | #80 | Scrum Master · Zuriel | Peer evaluation coordination | Actual teammate submissions; do not fabricate |
| 9 | S4-TST-06 | #75 | Tester · Laurence | Final test sign-off | Tester evidence and disposition of defects |
| 10 | S4-SM-05 | #74 | Scrum Master · Zuriel | Final review, retrospective and project report | Actual PR merges, QA evidence and release state |

## Current verified local preparation

- Developer S4 tasks #99, #93, #90, #89, #87, #86, #83 and #77 have local feature commits. They are not thereby published or integrated.
- DBA-01 through DBA-05 have corrected local drafts and fresh disposable PostgreSQL evidence; DBA-06 has updated rebuild/backup/restore documentation. Marco review and owner publication remain pending.
- UIX-01 #101, UIX-02 #100, UIX-03 #97 and UIX-04 #94 have PNG exports from their retained HTML sources. The PNGs are placed in the existing shared Figma file: UIX-01 on its own page, and UIX-02/03/04 as separately named image layers on a shared page to stay within the Starter three-page limit. The image layers were confirmed from a fresh Figma tab; Elish's editor invite is still pending acceptance. UIX-05 #78 remains a separate actual-screen review.
- Scrum Master tasks and Tester deliverables remain owner-controlled. No Tester work has been created or modified by this board.
- S3-SM-05 #104 is open. The Sprint 3 handoff must be verified before closing this planning task.

## Release-blocking risks and owners

| Risk | Accountable owner | Gate |
|---|---|---|
| Professor-reported first-password and password-reset failures lack hosted end-to-end verification. | Developer · Gabriel, with DB Admin support | Do not sign off release until authorized test accounts complete invitation, setup, reset, expiry and blocked-account checks. |
| S3/S4 migrations are not shown in the last read-only hosted Supabase snapshot (2026-11-29); the Vercel production Supabase ref is not matched, and the dashboard showed no backups. | DB Admin · Marco; deployment decision by Scrum Master | Do not claim hosted schema parity or apply production migrations without backup/recovery authorization. |
| Sales/payment permission behavior must match the rights catalogue; there is no Payment-specific right. | Developer · Gabriel | Use the approved Admin/Superadmin-only payment contract; verify direct requests as well as navigation. |
| Figma is at its three-page Starter limit; UIX-02/03/04 PNGs share one page. | UI/UX · Elish | Review the four PNG image layers in the shared file. Elish's editor invitation is pending acceptance; do not claim UIX-05 usability or Figma-editable source from the PNGs. |
| Human test cases and sign-off are still owned by the independent Tester. | Tester · Laurence | Keep all six S4-TST issues open until Laurence publishes evidence and dispositions. |

## Human review and handoff gates

- Zuriel: reconcile this draft with S3-SM-05 #104 and the actual Sprint 3 handoff before finalizing S4 planning.
- Elish: accept the pending Figma editor invitation, review UIX-01/02/03/04 PNG layers in the shared file, and complete UIX-05 only against the actual built application screens.
- Marco: review and publish DBA drafts under his own account after inspecting migrations, tests and restore evidence.
- Gabriel: review Developer task commits, run the relevant individual and combined checks, and publish only after owner review.
- Laurence: independently execute and publish the six S4-TST deliverables.
- Scrum Master: perform the authorized PR review/merge sequence only after current checks and genuine approvals pass.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- The S4 task PRs listed above (Developer #228–#235, DBA #206 and #236–#240, UI/UX #241–#244, Scrum Master #245–#247) were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. None of that work was integrated.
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
