# S3-SM-05 Sprint 3 Review, Retrospective and Handoff

- **Issue:** [#104 — Sprint 3 review and retrospective report](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/104)
- **Owner:** Scrum Master · Zuriel
- **Last updated:** 2026-12-08
- **State:** Sprint 3 engineering and design work is complete on its task branches. It is not merged yet, and Sprint 3 testing has not started, so Sprint 3 is not accepted.

## What Sprint 3 delivered

The Human Resources module (guide §3.5):

- Departments and Jobs: list, search as you type, add, edit, delete and restore, with Admin-only Active / Inactive / All tabs.
- Employees: list with the columns from the guide, search as you type, add and edit forms, separation date (never before the hire date), soft delete and restore. Employee Q9006 in the demo data is both separated and deleted.
- Job History: add, edit and delete rows by effective date (one row per employee per date), listed newest first; the employee profile shows the current job and department and a timeline.
- Rights: salary and Job History need `view_job_history`; birth date is shown to Admin and Superadmin only; deleted HR rows cannot be edited.
- Database: current job/department view, unique effective date, optional link from an account to an employee, child-record rules with locking, synthetic HR demo data, indexes and a backup/restore script.

## Task reconciliation

| Role | Issues | State on 2026-12-08 |
|---|---|---|
| Developer · Gabriel | S3-DEV-01 #130, 02 #127, 03 #123, 04 #119, 05 #116, 06 #114, 07 #111, 08 #107 | Complete on `s3/dev-01` … `s3/dev-08` (stacked). Not merged. |
| DB Admin · Marco | S3-DBA-01 #132, 02 #125, 03 #121, 04 #117, 05 #115, 06 #109 | Complete on `s3/dba-01` … `s3/dba-06`. Not merged. |
| UI/UX · Elish | S3-UIX-01 #131, 02 #128, 03 #124, 04 #120, 05 #108 | UIX-01…04 on their branches. UIX-05 (usability review of the built screens) handled separately. Not merged. |
| Scrum Master · Zuriel | S3-SM-01 #133, 02 #129, 03 #122, 04 #112, 05 #104 | Reports on `s3/sm-01` … `s3/sm-05`. Not merged. |
| Tester · Laurence | S3-TST-01 #126, 02 #118, 03 #113, 04 #110, 05 #106, 06 #105 | Not started; no branches. |

PRs opened earlier for the Sprint 3 branches were closed unmerged and archived because they were opened too early. Each member now opens new PRs for their own branches and a teammate reviews each one. Order: DB migrations first (`s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then Sprint 3 and Sprint 4 DBA), then the Sprint 1–2 follow-ups, then the Developer stack `s3/dev-01` → … → `s3/dev-08` and on into Sprint 4. UI/UX and Scrum Master documents can merge at any time.

## Verification

Local rebuild of all Sprint 1–4 work on 2026-12-08 (Supabase CLI 3.0.0 on Docker):

- 43 migrations and the seed applied cleanly.
- Unit tests 517/517 pass; TypeScript check passes; production build succeeds.
- SQL tests 34/34 pass, including all Sprint 3 tests (`s3_dba_01` … `s3_dba_06`, `s3_dev08_hr_salary_access`). Concurrency scripts 5/5 pass, including the HR parent/child race test. The backup/restore script passes.

Final local follow-up: the authenticated Employees screen rendered at desktop and phone widths. Full release sign-off remains pending.

These are engineering checks. They are not the Tester's acceptance tests, which have not started.

## Sprint review

> **To be filled by the team:** review date, attendees, what was demonstrated, feedback received.

## Retrospective

No Sprint 3 retrospective meeting is recorded, so no team conclusions are written here.

> **To be filled by the team:** what went well, what to improve, agreed actions.

Observations from the sprint record (Scrum Master, not meeting outcomes):

- The Developer work was built as a stack of eight branches. It kept each task's diff small but means the PRs must merge strictly in order.
- PRs were opened before the work was ready for review and had to be closed; new PRs are opened by each role owner.
- Testing did not start during the sprint.

## Handoff to Sprint 4

- Sprint 4 Sales and Reports use the Sprint 3 Employee data (salesperson, Active/All Employees and Job History reports). That code is complete and included in the rebuild above.
- Sprint 3 cannot be accepted until its PRs are reviewed and merged and Laurence's six Sprint 3 test tasks are done.
- Sprint 2 carryover (S2-SM-04, S2-SM-05 and the six Sprint 2 Tester PRs) is still open; see `docs/sprint-3-carryover-prioritization.md`.
