# Sprint 4 Mid-Sprint Check and Impediment Log

- **Issue:** [#96 — Mid-sprint check and impediment log](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/96)
- **Owner:** Scrum Master · Zuriel
- **Mid-sprint check:** 2026-12-02 · **Impediment status updated:** 2026-12-08
- **Note:** this is a status record taken from the branches and GitHub. No mid-sprint meeting is recorded, so no attendance or team decisions are written here.

> **To be filled by the team if a stand-up was held:** date, attendees, decisions.

## Progress at mid-sprint (2026-12-02)

| Role | Sprint 4 issues | State at mid-sprint |
|---|---|---|
| Developer · Gabriel | DEV-01 #99, 02 #93, 03 #90, 04 #89, 05 #87, 06 #86, 07 #83, 08 #77 | Commits on all eight task branches. None merged. |
| DB Admin · Marco | DBA-01 #102, 02 #98, 03 #95, 04 #91, 05 #88, 06 #79 | Price snapshots, payment balances, report queries, audit view and sales child rules prepared and checked on a disposable PostgreSQL database. Not yet pushed. |
| UI/UX · Elish | UIX-01 #101, 02 #100, 03 #97, 04 #94, 05 #78 | UIX-01…04 exported as PNG and placed in the shared Figma file. UIX-05 needs the built screens. |
| Scrum Master · Zuriel | SM-01 #103, 02 #96, 03 #84, 04 #80, 05 #74 | SM-01 and SM-03 drafted; this check in progress. |
| Tester · Laurence | TST-01 #92, 02 #85, 03 #82, 04 #81, 05 #76, 06 #75 | Not started. |

## Impediment log

| Class | Impediment (2026-12-02) | Owner | Status on 2026-12-08 |
|---|---|---|---|
| Release | No Sprint 4 PRs reviewed or merged. | All role owners; Zuriel coordinates | All task branches are on GitHub. Earlier PRs were closed unmerged and archived because they were opened too early. Each member now opens new PRs for their own branches, reviewed by a teammate, in the agreed order. **Open.** |
| Release | Hosted database, Auth/RLS and the deployed commit not verified. | Marco (database), Gabriel (app) | Hosted Supabase still has only the Sprint 2 migrations. After the PRs merge: back up, then apply with `scripts/db-push.sh`. **Open.** |
| Release | No Tester results for Sprint 4. | Laurence | S4-TST-01…06 not started. **Open.** |
| Release | First-password and reset email delivery not re-checked (S2-TST-05 #136, PR #201). | Gabriel; Laurence for test results | Reset now redeems Supabase Auth's one-time recovery link on the server (S1-DEV-04). Delivery to a real mailbox still unchecked. **Open.** |
| Release | Fresh rebuild failed under Supabase CLI v3 (`LOCK TABLE` outside a transaction). | Marco | Found during the 2026-12-08 rebuild and fixed: explicit `BEGIN;`/`COMMIT;` in the four affected DBA tasks. All 43 migrations and the seed now apply. **Resolved on branches.** |
| Task | Figma Starter plan page cap. | Elish | UIX-01…04 delivered as PNG boards; UIX-02/03/04 share one Figma page. **Worked around.** |
| Task | UIX-05 needs the built screens. | Elish | Screens are built; the review is handled separately. **Open.** |
| Carryover | S2-SM-04 #142 and S2-SM-05 #134 open; PR #177 merged into `s2/sm-03` by mistake. | Zuriel | Both reports updated on their branches; new PRs to be opened. **Open.** |
| Security | Salary and Job History data in HR screens and reports. | Gabriel, Marco | Salary hidden without `view_job_history`, also in the Job History report; `s3_dev08_hr_salary_access` passes. **Done on branches, not merged.** |

## Verification on 2026-12-08

Local rebuild of all Sprint 1–4 work (Supabase CLI 3.0.0 on Docker): 43 migrations and the seed applied cleanly. Unit tests 517/517, TypeScript check and production build pass. SQL tests 34/34, concurrency scripts 5/5 (including the Sales child-record race and the migration lock gate) and the backup/restore script pass. Details: `docs/s4-dba-06-rebuild-backup-and-restore.md`.

Final local follow-up: Sales and Reports rendered at phone widths, and all seven reports responded for Superadmin. Full release sign-off remains pending.

## Gates before the live demonstration

- [ ] PRs reviewed by a teammate and merged in the agreed order.
- [ ] Hosted database backed up, then the Sprint 3–4 migrations applied; deployed app confirmed to use that project.
- [ ] Demo accounts (Superadmin, Admin, User) ready; passwords kept outside the repository.
- [ ] Demo run once end to end with the script in `docs/sprint-4-release-checklist-and-demo-script.md`.
- [ ] Laurence's Sprint 4 test results recorded, and reported defects resolved or carried forward.
