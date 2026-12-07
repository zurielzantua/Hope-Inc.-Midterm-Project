# Sprint 3 Planning Notes and Board

Issue: [#133 — Sprint 3 planning notes and board](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/133)

Owner: Scrum Master · Zuriel
Planning snapshot: 2026-12-02
Schedule: 10 working days; due-day targets follow the revised Sprint Task Plan and are relative to the sprint start date.

**GitHub check (2026-12-02):** Issue #133 remains open; no PR exists for S3-SM-01. The other platform and test evidence below keeps its recorded date and was not refreshed in this documentation update.

## 2026-12-05 publication update

The previously local Sprint 3 task branches have now been published for owner review. This dated update supersedes the 2026-12-02 counts below; the earlier snapshot is preserved as history.

- Open S3 task PRs: Developer #198 and #213–#219, DBA #207–#212, UI/UX #220–#223, plus this Scrum Master branch. None is merged.
- Developer #213–#219 are a documented temporary stack based on `s3/dev-01` (#198). Each PR carries one task diff; retarget them down the stack after #198 merges.
- Tester tasks #105/#106/#110/#113/#118/#126 remain Laurence's human-owned work. S3-UIX-05 #108 and S3-SM-05 #104 remain open.
- Merged Sprint 3 velocity is still 0. Owner review, Tester acceptance, hosted Supabase/Auth/RLS verification and deployment confirmation remain external gates.

> **Draft, not final Sprint 3 sign-off:** S2-SM-05 #134 remains open. Its backlog disposition and handoff must be reconciled by Zuriel before Sprint 3 entry is finalized. This board records that carryover instead of treating it as complete.

## Sprint goal

Deliver the Human Resources module with Department and Job lookup CRUD, Employee search/forms/lifecycle, effective-dated Job History, current-position derivation and authorization-aware profiles. Keep salary and birth-date access restricted, validate the database relationships and preserve historical rows. Laurence independently owns the six official Sprint 3 testing tasks.

## Definition of done

- Each task meets its issue's acceptance criteria on its own issue branch and receives its owner's review.
- Database migrations replay and upgrade in the documented order on a disposable PostgreSQL/Supabase-compatible environment; no hosted migration is applied without DB Admin approval.
- Type, build, unit and SQL checks are reported from the exact tested commit. Local PostgreSQL evidence is not hosted Supabase Auth/PostgREST/RLS evidence.
- PRs are issue-specific, target `setup/initial-project-structure`, have clean diffs, current required checks and genuine teammate approvals.
- Tester results, UI/UX review, hosted verification and Scrum Master event evidence are recorded only after they actually occur.

## Official 30-task board

| Day | Task | Issue | Owner | Planned deliverable | Main dependency / coordination |
|---:|---|---:|---|---|---|
| 1 | S3-SM-01 | [#133](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/133) | Zuriel · SM | Planning notes and board | S2-SM-05 #134 backlog disposition |
| 2 | S3-DEV-01 | [#130](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/130) | Gabriel · DEV | Department list and CRUD | HR rights; S3-DBA-04 coordination |
| 2 | S3-DBA-01 | [#132](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/132) | Marco · DBA | Current Job/Department query | Existing Employee, Job, Department, Job History contracts |
| 2 | S3-UIX-01 | [#131](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/131) | Elish · UIX | Department/Job wireframes | S3-SM-01; Student Guide §3.5 |
| 3 | S3-DEV-02 | [#127](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/127) | Gabriel · DEV | Job list and CRUD | HR rights; S3-DBA-04 coordination |
| 3 | S3-UIX-02 | [#128](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/128) | Elish · UIX | Employee list/form/profile wireframes | UIX-01; Student Guide §3.5 |
| 3 | S3-SM-02 | [#129](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/129) | Zuriel · SM | Prioritize Sprint 2 carryover | Current S2 backlog disposition |
| 3 | S3-TST-01 | [#126](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/126) | Laurence · TST | Department/Job testing | Built lookup screens |
| 4 | S3-DEV-03 | [#123](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/123) | Gabriel · DEV | Employee list/search/filter | S3-DBA-01; privacy and HR rights |
| 4 | S3-DBA-02 | [#125](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/125) | Marco · DBA | Job History effective-date uniqueness | Operator-approved: one row per Employee/effective date |
| 4 | S3-UIX-03 | [#124](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/124) | Elish · UIX | Job History timeline design | UIX-02; current-position contract |
| 5 | S3-DEV-04 | [#119](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/119) | Gabriel · DEV | Employee Add/Edit forms | Employee data contract; birth-date policy |
| 5 | S3-DBA-03 | [#121](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/121) | Marco · DBA | Optional `app_user.empno` association | Existing Employee key; no implicit HR rights |
| 5 | S3-UIX-04 | [#120](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/120) | Elish · UIX | HR high-fidelity designs/handoff | UIX-01/02/03; actual screen contracts |
| 5 | S3-SM-03 | [#122](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/122) | Zuriel · SM | Midpoint status/impediments | Actual task evidence; no invented events |
| 5 | S3-TST-02 | [#118](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/118) | Laurence · TST | Employee testing | Built Employee screens and test accounts |
| 6 | S3-DEV-05 | [#116](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/116) | Gabriel · DEV | Separation, soft-delete and restore | DEV-04; S3-DBA-04 parent rules |
| 6 | S3-DBA-04 | [#117](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/117) | Marco · DBA | Employee/Job/Department child restrictions | Existing foreign keys; DEV lifecycle writes |
| 6 | S3-DEV-06 | [#114](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/114) | Gabriel · DEV | Job History operations | DBA-01/02/04; add/edit/delete rights |
| 7 | S3-DBA-05 | [#115](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/115) | Marco · DBA | Synthetic HR demo data | DBA-01/02/03/04; never use production people/salaries |
| 7 | S3-TST-03 | [#113](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/113) | Laurence · TST | Job History/effective-date/salary tests | DEV-06 and DBA-01/02/04 |
| 8 | S3-DEV-07 | [#111](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/111) | Gabriel · DEV | Employee profile and timeline | DEV-06; DBA-01; salary/privacy rights |
| 8 | S3-DBA-06 | [#109](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/109) | Marco · DBA | HR query-plan review and backup/restore | DBA-01–05; representative data and disposable restore |
| 8 | S3-SM-04 | [#112](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/112) | Zuriel · SM | Velocity and Sprint 4 risks | Actual accepted task/PR data |
| 8 | S3-TST-04 | [#110](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/110) | Laurence · TST | Salary and HR-permission tests | DEV-08 and authorized test accounts |
| 9 | S3-DEV-08 | [#107](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/107) | Gabriel · DEV | Final HR history/salary authorization | DEV-01–07; DBA-01–04 |
| 9 | S3-UIX-05 | [#108](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/108) | Elish · UIX | Built-screen usability review | Implemented HR screens; genuine screenshots/review |
| 9 | S3-TST-05 | [#106](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/106) | Laurence · TST | Sprint 1–2 regression | Stable integrated preview |
| 9 | S3-TST-06 | [#105](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/105) | Laurence · TST | Defect reports/fix verification | Actual defect evidence |
| 10 | S3-SM-05 | [#104](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/104) | Zuriel · SM | Review, retrospective and handoff | Real PR merges, Tester results and release evidence |

## Sprint 2 backlog disposition for Sprint 3 entry

| Carryover | Current verified state | Sprint 3 handling |
|---|---|---|
| S2-SM-04 #142 | Issue remains open. PR #177 was merged into `s2/sm-03`, not the integration branch. | Keep as carryover until the issue-specific deliverable is recovered and integrated; do not count the wrong-base merge as Sprint 2 integration. |
| S2-SM-05 #134 | Issue remains open; it depends on S2-SM-04, Tester outcomes and completed Sprint 2 evidence. | Zuriel owns actual disposition in this task; no retrospective or review result is fabricated. |
| S2-TST-01–06 #156/#149/#143/#140/#136/#135 | All six issues are human-owned by Laurence and remain open. PRs #199–204 are open; none is merged yet. | Track as human-owned carryover/verification. Do not create branches or reports for the Tester. |

## Dependency classes

- **Hard implementation:** DBA-01 provides the derived position view; DBA-02 enforces one history row per Employee/effective date; DBA-03 adds the optional account link; DBA-04 serializes child writes and protects parent deactivation. DEV-03/04/05/06/07/08 consume these contracts in order where required.
- **Coordination:** UIX-01/02/03 settle screen fields and History interactions; DBA-03 coordinates the optional `app_user.empno` association; SM-02 documents the S2 carryover decision. These do not justify waiting for an unrelated PR when a local validated contract exists.
- **Verification:** DBA-04 final behavior is exercised by Employee/Job/Department implementations; DBA-05 fixtures support integrated tests; DBA-06 plans use representative data; UIX-05 and Tester tasks require actual built screens and an authorized test environment; SM-03/04/05 require real progress/events/merges.

## Current evidence snapshot

- S3 Developer #130–107 has local commits on `s3/dev-01`–`s3/dev-08`; those commits are represented in the local S3/S4 Developer preview at `9be7a60a9d8634f0279051084ae3a8767201f90e`. The existing local validation record reports 343/343 Node tests and a passing production build, with the existing React 18/Next 16 deprecation warning. This documentation update did not rerun either check.
- S3 DBA-01–06 are prepared in isolated worktrees. DBA-01–04 tests passed on a disposable S3 clone; DBA-05/06 seed/index/backup work passed the local S3→S4 upgrade and restore checks. All remain uncommitted pending Marco's review and publication.
- S3 UIX-01–04 have local HTML wireframes/handoff drafts. Figma was not created or edited because the Team Starter file cap and Figma MCP call limit blocked further design-file work. UIX-05 actual built-screen review remains unverified.
- The 2026-12-02 GitHub check found S3-DEV-01 PR #198 as the only S3 task PR. It targets `setup/initial-project-structure`, is open and mergeable, has successful Vercel checks, and still requires review. No S3 task PR is merged. Local commits/drafts are not PRs or integrated work.

## Risks and human gates

- **Zuriel:** reconcile open S2-SM-05 #134 and the S2-SM-04 wrong-base PR #177 before finalizing the S3 entry/backlog disposition.
- **Marco:** review/publish DBA branches, incorporate S3-DBA-06 migration `20261129165339` in the later S4 migration replay, and approve any hosted migration/recovery action.
- **Elish:** review the local UIX drafts and decide the approved Figma handoff path; no design is claimed as Figma-published.
- **Gabriel:** review/publish Developer branches and complete authorized hosted authentication/deployment checks.
- **Laurence:** independently complete all six S3 Tester issues and publish actual evidence. Do not infer acceptance from engineering tests.
- **Release sign-off:** professor-reported first-password/reset flows, hosted SMTP/redirects, remote Supabase project identity, hosted migration/RLS state, actual Vercel production commit and human Tester results remain release gates.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- PRs #207–#227 (S3 Developer, DBA, UI/UX and Scrum Master), cited above as open, were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. None of that work was integrated.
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
