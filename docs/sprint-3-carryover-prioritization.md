# Sprint 2 Carryover Prioritization for Sprint 3

- **Issue:** [#129 — Re-prioritize any Sprint 2 carryover](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/129)
- **Owner:** Scrum Master · Zuriel
- **Prioritized:** 2026-12-02 · **Status updated:** 2026-12-08

This register keeps unfinished Sprint 2 work separate from the 30 planned Sprint 3 tasks. Carryover does not add to the Sprint 3 task count, and no Tester work is reassigned to another role.

## Priority and disposition

| Priority | Carryover | State on 2026-12-08 | Owner | Disposition |
|---|---|---|---|---|
| P0 · integration | S2-SM-04 #142 (velocity and burndown) | PR #177 was merged into `s2/sm-03`, not `setup/initial-project-structure`. The report is on `s2/sm-04`, not merged. | Zuriel | Open a new PR to `setup/initial-project-structure`, get a teammate's review, merge. Do not count #177. |
| P0 · acceptance | S2-SM-05 #134 (review and retrospective) | Report on `s2/sm-05`, not merged. Retrospective details still to be filled by the team. | Zuriel | Merge after S2-SM-04. Record the retrospective only once it has been held. |
| P0 · regression | S2-TST-05 #136, PR #201 | Open, not reviewed. Reports 35 cases: 26 pass, 5 partial, 2 blocked, 2 not run; email delivery blocked. | Laurence | Finish the remaining cases, especially invitation and reset email delivery. |
| P0 · rights | S2-TST-04 #140, PR #204 | Open, not reviewed. Reports 20 allowed-path and 9 denied-path cases pass; RTS-30 not run, RTS-31 partial. | Laurence | Finish the Admin/User matrix. HR keeps its separate `view_job_history` right. |
| P1 · data integrity | S2-TST-03 #143, PR #200 | Open, not reviewed. Reports 18 cases: 12 pass, 4 partial, 2 blocked. | Laurence | Finish the delete/restore checks. |
| P1 · pricing | S2-TST-02 #149, PR #203 | Open, not reviewed. Reports 14 Product and 14 Price History cases, 11 pass / 2 partial / 1 blocked in each. | Laurence | Finish the create/reload and history checks. |
| P1 · customers | S2-TST-01 #156, PR #202 | Open, not reviewed. Reports 22 cases: 16 pass, 5 partial, 1 blocked. | Laurence | Finish the role checks; report any defect to its owner. |
| P1 · defects | S2-TST-06 #135, PR #199 | Open, not reviewed. Reports 134 cases: 105 pass, 19 partial, 7 blocked, 3 not run. | Laurence | Keep the reported dispositions; verify fixes once merged. |

The Tester figures are copied from the PR descriptions. They are Laurence's results and are not accepted until reviewed.

## Sprint 2 code that changed after the sprint

The Sprint 2 Developer and DB Admin PRs (#178–#185, #186–#188, #190, #191, #193) are merged. Later review against the Student Guide produced follow-up commits on the Sprint 2 task branches, which are not merged yet:

- S2-DEV-01 and S2-DEV-04: Admin-only Active / Inactive / All tabs with counts; the lists filter as you type.
- S2-DEV-03 and S2-DEV-06: inactive rows can no longer be edited; the row action is labelled "Delete" as in the guide.
- S2-DEV-07: inactive Price History rows can be restored; Price History has status tabs and a "Delete" label.
- S2-DBA-04: explicit `BEGIN;`/`COMMIT;` in its `LOCK TABLE` migration so a fresh rebuild works with Supabase CLI v3 (behaviour unchanged; see `docs/s4-dba-06-rebuild-backup-and-restore.md`).

These follow the agreed PR order: DB migrations first (`s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then Sprint 3 and Sprint 4 DBA), then the Sprint 1–2 follow-ups, then the Developer stack.

## Effect on Sprint 3

- Sprint 3 HR work did not wait for the carryover. It is complete on its task branches and not merged yet.
- Carryover blocks closing Sprint 2 and the final project sign-off, not Sprint 3 development.
- The hosted Supabase project still ends at the Sprint 2 migration `20261122134849` (read-only check, 2026-11-30). Applying the later migrations is Marco's step after the PRs merge and a backup is taken.

Final local follow-up: the authenticated Employees screen rendered at desktop and phone widths. Full release sign-off remains pending.
