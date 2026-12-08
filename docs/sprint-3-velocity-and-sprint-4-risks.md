# Sprint 3 Velocity and Sprint 4 Risk Register

- **Issue:** [#112 — Update velocity and Sprint 4 risk register](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/112)
- **Owner:** Scrum Master · Zuriel
- **First snapshot:** 2026-12-02 · **Updated:** 2026-12-08

Velocity is counted in tasks, because the plan has no story points. A task counts as **merged** only when its PR is merged into `setup/initial-project-structure`. **Completed on branch** means the work is finished and pushed to its task branch but not yet merged.

## Sprint 3 velocity

| Role | Planned | Completed on branch | Merged |
|---|---:|---:|---:|
| Developer · Gabriel | 8 | 8 (`s3/dev-01` … `s3/dev-08`) | 0 |
| DB Admin · Marco | 6 | 6 (`s3/dba-01` … `s3/dba-06`) | 0 |
| UI/UX · Elish | 5 | 4 (`s3/uix-01` … `s3/uix-04`); UIX-05 is handled separately | 0 |
| Scrum Master · Zuriel | 5 | 5 (`s3/sm-01` … `s3/sm-05`) | 0 |
| Tester · Laurence | 6 | 0 (not started) | 0 |
| **Total** | **30** | **23** | **0** |

**Merged velocity is 0.** PRs opened earlier for these branches were closed unmerged and archived because they were opened before review was ready. Each member now opens new PRs for their own branches, reviewed by a teammate, in the agreed order (DB migrations first, then the Sprint 1–2 follow-ups, then the Developer stack).

The local rebuild of 2026-12-08 applied 43 migrations and the seed. Unit tests 517/517, TypeScript and the production build pass; 34/34 SQL tests, 5/5 concurrency scripts and the backup/restore script pass.

## Sprint 4 risk register

| Priority | Risk | Owner | Status on 2026-12-08 / mitigation |
|---|---|---|---|
| P0 | Sprint 3 and Sprint 4 work is not merged; the Developer branches form one long stack. | All role owners; Zuriel coordinates | Merge in the agreed order, one PR at a time, each reviewed by a teammate: `s2/dba-04`, `s1/dba-03`, `s1/dba-06`, Sprint 3 and Sprint 4 DBA; then Sprint 1–2 follow-ups; then `s3/dev-01` → … → `s3/dev-08` → `s4/dev-01` → `s4/dev-02` → `s4/dev-03` → `s4/dev-06` / `s4/dev-07`; `s4/dev-04` → `s4/dev-05`; `s4/dev-08`. UI/UX and SM docs at any time. |
| P0 | No Tester results for Sprint 3 or Sprint 4; Sprint 1–2 Tester PRs unreviewed. | Laurence | S3-TST and S4-TST not started. S1-TST-04/05/06 (#195–#197) and S2-TST-01…06 (#199–#204) open and unreviewed. Final acceptance depends on these. |
| P0 | Hosted Supabase has only the Sprint 2 migrations (read-only check 2026-11-30); Free plan has no managed backups. | Marco | After the PRs merge: take a backup, then apply the remaining migrations with `scripts/db-push.sh`. |
| P0 | Supabase CLI v3 does not wrap migrations in a transaction, so files with a top-level `LOCK TABLE` failed on a fresh rebuild. | Marco | Fixed: the four affected DBA tasks (S2-DBA-04, S3-DBA-04, S4-DBA-01, S4-DBA-05) now use explicit `BEGIN;`/`COMMIT;`. Behaviour unchanged; recorded in `docs/s4-dba-06-rebuild-backup-and-restore.md`. |
| P1 | First-password and password-reset emails not re-checked against a real mailbox. | Gabriel | Reset now uses Supabase Auth's recovery link with a verified one-time token (S1-DEV-04). Email delivery still needs a real end-to-end check. |
| P1 | Google sign-in needs Google credentials. | Gabriel | The button and callback are wired (S1-DEV-03) and stay disabled until a Google OAuth client is configured. Not configured locally. |
| P1 | HR salary, Job History and birth date must stay restricted. | Gabriel, Marco | `view_job_history` gate and Admin/Superadmin-only birth date in place; `s3_dev08_hr_salary_access` passes. |
| P1 | Sales, Payments and Reports depend on HR, Customer and Product data. | Gabriel, Marco | All built and included in the rebuild. Top reports skip sales with no amount (S4-DBA-03); the NB0005 price gap is fixed (S4-DBA-01). |
| P1 | UI/UX usability review of the built screens (S3-UIX-05, S4-UIX-05). | Elish | Handled separately. |

Final local follow-up: the authenticated Employees screen rendered at desktop and phone widths. Full release sign-off remains pending.
