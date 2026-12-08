# S2-SM-05 Sprint 2 Final Review and Retrospective

- **Issue:** [#134 — Sprint 2 review and retrospective report](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/134)
- **Owner:** Scrum Master · Zuriel
- **Last updated:** 2026-12-08
- **State:** Sprint 2 delivery is complete for Developer, DB Admin and UI/UX. Sprint 2 is not closed: two Scrum Master reports and the six Tester tasks are still open.

## Sprint 2 goal

Customers and Products (with Price History and the price in force on a date), each with search, create/edit, soft delete and restore, Status and Stamp columns, and per-action rights checked on the server.

## Delivery against the 30 planned tasks

| Role | Tasks | Merged into `setup/initial-project-structure` | Notes |
|---|---|---:|---|
| Developer · Gabriel | S2-DEV-01…08 | 8/8 | PRs #178–#185. Follow-up fixes (status tabs on S2-DEV-01/04, S2-DEV-03 and S2-DEV-06 fixes, S2-DEV-07 follow-up) are on their task branches and not merged yet. |
| DB Admin · Marco | S2-DBA-01…06 | 6/6 | PRs #193, #186, #187, #188, #190, #191. S2-DBA-04 has a follow-up on `s2/dba-04` (explicit `BEGIN;`/`COMMIT;` for Supabase CLI v3), to be merged first in the DBA order. |
| UI/UX · Elish | S2-UIX-01…05 | 5/5 | PRs #168, #169 (+ correction #170), #172, #173, #174. |
| Scrum Master · Zuriel | S2-SM-01…05 | 3/5 | SM-01 #166, SM-02 #175, SM-03 #176 merged. SM-04 (velocity/burndown) and SM-05 (this report) are on `s2/sm-04` and `s2/sm-05`, not merged. |
| Tester · Laurence | S2-TST-01…06 | 0/6 | PRs #199–#204 are open and not yet reviewed. |

**22 of 30 tasks merged.** Full merge times and the burndown are in `docs/sprint-2-velocity-and-burndown.md` (S2-SM-04).

### Correction to the Sprint 2 planning notes

`docs/sprint-2-planning-notes-and-board.md` (S2-SM-01) lists S2-SM-04 as "Not opened". That was true at planning time. S2-SM-04's report was later written: its first PR (#177) was merged into `s2/sm-03` by mistake, and the report is now on branch `s2/sm-04`, waiting for a new PR to `setup/initial-project-structure`.

## Test results reported by the Tester

Copied from Laurence's open PR descriptions (2026-11-30). Partial, blocked and not-run cases are not passes, and none of these PRs has been reviewed yet.

| Tester task | PR | Reported result |
|---|---:|---|
| S2-TST-01 Customer #156 | [#202](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/202) | 22 cases: 16 pass, 5 partial, 1 blocked |
| S2-TST-02 Product / Price History #149 | [#203](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/203) | 14 cases each: 11 pass, 2 partial, 1 blocked |
| S2-TST-03 Soft delete #143 | [#200](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/200) | 18 cases: 12 pass, 4 partial, 2 blocked |
| S2-TST-04 Rights #140 | [#204](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/204) | 20 allowed-path and 9 denied-path cases pass; RTS-30 not run, RTS-31 partial |
| S2-TST-05 Regression #136 | [#201](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/201) | 35 cases: 26 pass, 5 partial, 2 blocked, 2 not run |
| S2-TST-06 Bug reports #135 | [#199](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/199) | 134 cases: 105 pass, 0 fail, 19 partial, 7 blocked, 3 not run |

Two points in these reports need Laurence's attention when they are reviewed: the S2-TST-02 summary banner says 5 partial / 1 blocked while its case table says 4 partial / 2 blocked, and #199 attributes the five-task totals (19 partial, 7 blocked) to S2-TST-01–03 only.

## Defects found after Sprint 2 and where they were fixed

Later work found Sprint 2 behaviour that did not match the Student Guide. Each fix is on its owning task branch and is not merged yet:

- The base migration had dropped the `2011-02-01` NB0005 price row, so 26 NB0005 sale lines (TR000075–TR000124) had no price. Fixed by a new S4-DBA-01 migration.
- Lists used a status drop-down instead of the Admin-only Active / Inactive / All tabs with counts (guide Fig. 9). Fixed on S2-DEV-01 and S2-DEV-04.
- Stamps did not use the guide format. Fixed by S1-DBA-06: every stamp now reads `CREATED/EDITED/DELETED/RESTORED <actor> YYYY-MM-DD H:MI AM` and names the signed-in user.
- Customer and Product lists now filter as you type (S2-DEV-01, S2-DEV-04); inactive rows cannot be edited and the row action is labelled "Delete" (S2-DEV-03, S2-DEV-06); Price History has status tabs and restore for inactive rows (S2-DEV-07).

## Verification on 2026-12-08

A full local rebuild of all Sprint 1–4 work (Supabase CLI 3.0.0 on Docker) applied 43 migrations and the seed cleanly. Unit tests 517/517, the TypeScript check and the production build pass; all 34 SQL tests, 5/5 concurrency scripts and the backup/restore script pass. Details: `docs/s4-dba-06-rebuild-backup-and-restore.md`.

Final local follow-up: Product search and read-only access were verified. Full release sign-off remains pending.

## Retrospective

No Sprint 2 retrospective meeting is recorded, so no attendance or team conclusions are written here.

> **To be filled by the team:** date, attendees, what went well, what to improve, agreed actions.

Observations from the sprint record (Scrum Master, not meeting outcomes):

- 22 of 30 tasks merged, mostly in one batch on 2026-11-23.
- One PR (#177) was merged into the wrong base branch.
- All six Tester PRs are still waiting for review, so Sprint 2 has no accepted test results yet.

## Remaining to close Sprint 2

1. Merge S2-SM-04 and this report through new PRs, each reviewed by a teammate.
2. Review and merge Laurence's six Tester PRs, and resolve or carry forward their partial, blocked and not-run cases.
3. Merge the Sprint 2 follow-up fixes listed above in the agreed order (DB migrations first, then the S1/S2 follow-ups).
4. Record the retrospective once it has been held.
