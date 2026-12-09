# Sprint 3 Planning Notes and Board

- **Issue:** [#133 — Sprint 3 planning notes and board](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/133)
- **Owner:** Scrum Master · Zuriel
- **Planned:** 2026-12-02 · **Status updated:** 2026-12-08
- **Schedule:** 10 working days; due days follow the revised Sprint Task Plan and count from the sprint start.

## Sprint goal

Deliver the Human Resources module with Department and Job lookup CRUD, Employee search/forms/lifecycle, effective-dated Job History, current-position derivation and authorization-aware profiles. Keep salary and birth-date access restricted, validate the database relationships and preserve historical rows. Laurence owns the six Sprint 3 testing tasks.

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
| 4 | S3-DBA-02 | [#125](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/125) | Marco · DBA | Job History effective-date uniqueness | Team decision: one row per Employee and effective date |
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

## Sprint 2 carryover at Sprint 3 entry

| Carryover | State | Sprint 3 handling |
|---|---|---|
| S2-SM-04 #142 | PR #177 was merged into `s2/sm-03`, not the integration branch. The report is on `s2/sm-04`. | Merge through a new PR; do not count #177. |
| S2-SM-05 #134 | Report on `s2/sm-05`, not merged. | Zuriel completes it from the real Sprint 2 record. |
| S2-TST-01…06 | Laurence's PRs #199–#204 are open and not yet reviewed. | Tracked as Tester carryover; the work stays with Laurence. |

## Dependency classes

- **Hard implementation:** DBA-01 provides the derived position view; DBA-02 enforces one history row per Employee/effective date; DBA-03 adds the optional account link; DBA-04 serializes child writes and protects parent deactivation. DEV-03/04/05/06/07/08 consume these contracts in order where required.
- **Coordination:** UIX-01/02/03 settle screen fields and History interactions; DBA-03 coordinates the optional `app_user.empno` association; SM-02 documents the S2 carryover decision. Agreed contracts let dependent work start before the predecessor PR merges.
- **Verification:** DBA-04 final behavior is exercised by Employee/Job/Department implementations; DBA-05 fixtures support integrated tests; DBA-06 plans use representative data; UIX-05 and Tester tasks require actual built screens and an authorized test environment; SM-03/04/05 require real progress/events/merges.

## Status on 2026-12-08

| Role | Sprint 3 tasks | State |
|---|---|---|
| Developer · Gabriel | S3-DEV-01…08 | Done on branches `s3/dev-01` … `s3/dev-08` (a stack, each on the previous one). Not merged. |
| DB Admin · Marco | S3-DBA-01…06 | Done on `s3/dba-01` … `s3/dba-06`. Not merged. |
| UI/UX · Elish | S3-UIX-01…05 | UIX-01…04 on their branches. UIX-05 (review of the built screens) is handled separately. Not merged. |
| Scrum Master · Zuriel | S3-SM-01…05 | Reports on `s3/sm-01` … `s3/sm-05`. Not merged. |
| Tester · Laurence | S3-TST-01…06 | Not started; no branches yet. |

- All Sprint 1–4 task branches are on GitHub. None of the Sprint 3 work is merged into `setup/initial-project-structure` yet, so merged Sprint 3 velocity is 0.
- PRs opened earlier for these branches were closed unmerged and archived because they were opened before the work was ready for review. Each team member now opens new PRs for their own role's branches, and a teammate reviews each one. Order: DB migrations first (`s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then the Sprint 3 and Sprint 4 DBA branches), then the Sprint 1–2 follow-ups, then the Developer stack `s3/dev-01` → … → `s3/dev-08` → `s4/dev-01` → `s4/dev-02` → `s4/dev-03` → `s4/dev-06` / `s4/dev-07`, then `s4/dev-04` → `s4/dev-05`, then `s4/dev-08`. UI/UX and Scrum Master documents can be merged at any time.
- A full local rebuild of all Sprint 1–4 work on 2026-12-08 (Supabase CLI 3.0.0 on Docker) applied 43 migrations and the seed cleanly. Unit tests 517/517, the TypeScript check and the production build pass. All 34 SQL tests, 5/5 concurrency scripts and the backup/restore script pass.
- Sprint 3 fixes made after review against the Student Guide: deleted HR rows can no longer be edited (S3-DEV-01/02/04/06/08), search filters as you type, delete buttons read "Delete", the employee list shows the columns from the guide, Job History is listed newest first, and a separation date before the hire date is rejected (S3-DBA-02).
- Final local follow-up: the authenticated Employees screen rendered at desktop and phone widths. Full release sign-off remains pending.

## Risks still open

- **Tester (Laurence):** the six Sprint 3 Tester tasks have not started. Sprint 3 cannot be accepted without them.
- **Review and merge:** every Sprint 3 PR still needs a teammate's review, in the order above.
- **Hosted database:** the Sprint 3 migrations are not applied to the hosted Supabase project. Marco applies them with `scripts/db-push.sh` after the PRs merge and after taking a backup.
- **Privacy:** salary and Job History stay behind the `view_job_history` right; birth date is shown to Admin and Superadmin only.
