# Sprint 3 Mid-Sprint Check and Impediment Log

- **Issue:** [#122 — Mid-sprint check and impediment log](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/122)
- **Owner:** Scrum Master · Zuriel
- **Mid-sprint check:** 2026-12-02 · **Impediment status updated:** 2026-12-08
- **Note:** this is a status record taken from the branches and GitHub. No mid-sprint meeting is recorded, so no attendance or team decisions are written here.

> **To be filled by the team if a stand-up was held:** date, attendees, decisions.

## Progress at mid-sprint (2026-12-02)

| Role | Planned | State at mid-sprint |
|---|---:|---|
| Developer · Gabriel | 8 | S3-DEV-01…08 had commits on their task branches. None merged. |
| DB Admin · Marco | 6 | S3-DBA-01…06 migrations, seed and tests prepared and checked on a disposable PostgreSQL database. Not yet pushed. |
| UI/UX · Elish | 5 | S3-UIX-01…04 wireframes and handoffs drafted as HTML. Figma work was limited by the Starter plan's three-page cap. UIX-05 needs the built screens. |
| Scrum Master · Zuriel | 5 | SM-01, SM-02 and this check drafted. |
| Tester · Laurence | 6 | Not started. |

Mid-sprint follow-ups recorded for the Developer tasks:

- S3-DEV-03: the Separation Date display needed a clean-up.
- S3-DEV-05: DB Admin to confirm that the HR child-record rules also hold when a write races with an Employee soft delete. The S3-DBA-04 concurrency script covers Employee, Department and Job, parent-first and child-first.
- S3-DEV-06: a standalone type check had not completed.

## Impediment log

| Priority | Impediment (2026-12-02) | Owner | Status on 2026-12-08 |
|---|---|---|---|
| P0 | S2-SM-04 #142 not integrated: PR #177 merged into `s2/sm-03` by mistake. | Zuriel | Report is on `s2/sm-04`; a new PR to `setup/initial-project-structure` will be opened and reviewed. **Open.** |
| P0 | S2-SM-05 #134 open; depends on the Sprint 2 Tester results. | Zuriel | Report updated on `s2/sm-05`; retrospective details still to be filled. **Open.** |
| P0 | Six Sprint 2 Tester PRs (#199–#204) have partial, blocked and not-run cases. | Laurence | Still open and not reviewed. **Open.** |
| P0 | Hosted Supabase has only the Sprint 2 migrations; hosted Auth, RLS and email delivery not re-checked. | Marco, Gabriel | Unchanged. The Sprint 3–4 migrations are applied to the hosted project after the PRs merge and a backup is taken. **Open.** |
| P1 | Figma Starter plan page cap limits the HR design files. | Elish | UIX-01…04 are delivered as HTML/PNG on their branches. **Worked around.** |
| P1 | UIX-05 needs the built HR screens. | Elish | The HR screens are built and pass the local rebuild; the review itself is handled separately. **Open.** |
| P1 | HR privacy: salary, Job History and birth date must stay restricted on every request. | Gabriel, Marco | Salary and Job History require `view_job_history`; birth date is Admin/Superadmin only; deleted HR rows cannot be edited (S3-DEV-01/02/04/06/08). SQL test `s3_dev08_hr_salary_access` passes. **Done on branches, not merged.** |
| P1 | S3-DEV-05 / S3-DBA-04 soft-delete race. | Gabriel, Marco | `s3_dba_04_hr_parent_concurrency.sh` passes in the 2026-12-08 rebuild. **Done on branches, not merged.** |
| P1 | S3-DEV-06 type check incomplete. | Gabriel | The full TypeScript check passes on the combined build of 2026-12-08. **Resolved.** |

## Status on 2026-12-08

- All Sprint 3 Developer, DB Admin, UI/UX and Scrum Master task branches are on GitHub. None is merged into `setup/initial-project-structure`.
- PRs opened earlier for these branches were closed unmerged and archived because they were opened too early. Each member now opens new PRs for their own branches, reviewed by a teammate. DB migrations merge first (`s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then Sprint 3 and Sprint 4 DBA), then the Sprint 1–2 follow-ups, then the Developer stack from `s3/dev-01` to `s3/dev-08` and on into Sprint 4.
- Local rebuild of all Sprint 1–4 work (Supabase CLI 3.0.0): 43 migrations and the seed applied; unit tests 517/517, TypeScript and production build pass; 34/34 SQL tests, 5/5 concurrency scripts and the backup/restore script pass.
- The S3-DBA-06 migration (`20261129165339`) sorts after S4-DBA-01 and S4-DEV-01 and before S4-DBA-02…05. The rebuild applies them in that order without problems.
- S3 Tester tasks (S3-TST-01…06) have not started.
- Final local follow-up: the authenticated Employees screen rendered at desktop and phone widths. Full release sign-off remains pending.
