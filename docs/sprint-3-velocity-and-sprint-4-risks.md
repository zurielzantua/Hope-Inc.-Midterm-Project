# Sprint 3 Velocity Snapshot and Sprint 4 Risk Register

Issue: [#112 — Update velocity and Sprint 4 risk register](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/112)

- **Owner:** Scrum Master · Zuriel
- **Snapshot:** 2026-12-02
- **State:** Draft status snapshot; S3-SM-03 #122 remains open

**GitHub check (2026-12-02):** Issue #112 remains open; no PR exists for S3-SM-04. All 30 Sprint 3 issues remain open; PR #198 remains open, with review required. External-platform observations and local validation below retain their recorded dates and were not refreshed for this update.

## 2026-12-05 publication update

The 2026-12-02 velocity table below is preserved as the historical snapshot. As of 2026-12-05 the publication state is:

| Measure | 2026-12-05 | Evidence |
|---|---:|---|
| Planned Sprint 3 tasks | 30 | Unchanged |
| Merged Sprint 3 task PRs | 0 | No S3 task PR is merged |
| Published Sprint 3 task PRs | 22 | Developer #198/#213–#219 (8), DBA #207–#212 (6), UI/UX #220–#223 (4), Scrum Master branches #133/#129/#122/#112 (4) |
| Developer local validation | 68/68 tests, build passed | `node --test tests/s3-dev*.test.mjs`, `npm run build` |
| DBA local validation | 33-migration replay + S3 SQL/concurrency checks | Fresh PostgreSQL 17.11 disposable database |
| Tester tasks completed here | 0 | Laurence's exclusive ownership |
| Remaining Sprint 3 task PRs | 8 | S3-TST-01–06, S3-UIX-05, S3-SM-05 |

Velocity remains **0 merged tasks**. Published PRs are not merged velocity. The Sprint 4 risks below still apply; the hosted Supabase/Auth/RLS and deployment gates remain unverified.

## Sprint 3 planned-versus-merged velocity

| Measure | Count at this snapshot | Evidence/meaning |
|---|---:|---|
| Planned Sprint 3 tasks | 30 | Original plan: 8 Developer, 6 DBA, 5 UI/UX, 5 Scrum Master, 6 Tester. |
| Merged Sprint 3 task PRs | 0 | S3-DEV-01 PR #198 is open to integration with Vercel checks successful and review required; no S3 task PR is merged. |
| Integrated Sprint 3 tasks | 0 | Local branches and the S3/S4 preview are not the official integration branch. |
| Developer tasks with local commits | 8 | `s3/dev-01`–`s3/dev-08`; only S3-DEV-01 #198 has an open PR. |
| DBA tasks with local drafts | 6 | `s3/dba-01`–`s3/dba-06`; disposable SQL evidence exists, but owner publication is pending. |
| UI/UX tasks with local drafts | 4 | `s3/uix-01`–`s3/uix-04` HTML artifacts; Figma review remains open. |
| Scrum Master tasks with local drafts | 3 | `s3/sm-01`, `s3/sm-02`, `s3/sm-04`; no PRs or meetings claimed. |
| Tester tasks completed by the orchestrator | 0 | All six remain under Laurence's exclusive ownership. |

**Velocity is 0 merged tasks at this point.** PR #198 is not counted as velocity until GitHub confirms its merge. The existing local preview record reports 343 passing Node tests and a passing `npm run build`; this documentation update did not rerun them. Those results are engineering-preview evidence, not merged velocity or accepted task count. No midpoint meeting, attendance, peer review or retrospective is inferred by this snapshot.

## Carryover and Sprint 4 risk register

| Priority | Risk / carryover | Owner | Evidence and impact | Mitigation / current S4 gate |
|---|---|---|---|---|
| P0 | S2-SM-04 #142 was not integrated to the official branch. | Zuriel | PR #177 is merged into `s2/sm-03`; issue #142 remains open. S2-SM-05 #134 remains open and depends on actual S2 evidence. | Recover/publish the issue-only deliverable and complete S2-SM-05 from real results. Does not block local HR/Sales work; blocks S2 closure and final release acceptance. |
| P0 | S2 Tester regression and permission evidence remains incomplete. | Laurence | S2 Tester issues #135/#136/#140/#143/#149/#156 remain open; PRs #199–204 are open. | Tester completes their own regression, rights and CRUD checks. Do not count these as passed. Blocks final cross-sprint sign-off, not independent local coding. |
| P0 | Hosted Supabase migration/deployment identity is not fully matched. | Marco + deployment owner | Read-only dashboard check on 2026-11-30 showed the `Hope Inc.` organization's `main` branch labeled PRODUCTION, Free plan, and latest migration `20261122134849 s2_dba_06_batch_product_prices_as_of`; no S3/S4 migrations are applied and Free has no managed backups. Vercel's Supabase project reference remains unmatched. | Verify production project/ref and arrange an authorized off-site recovery path before any hosted migration. Local disposable SQL tests passed; hosted Auth/PostgREST/RLS remains unverified. S4 implementation may continue locally; production release is blocked. |
| P0 | Professor-reported first-password and password-reset issues lack a fresh hosted end-to-end verification. | Gabriel, with Marco for Supabase settings | A setup invitation worked once, but full SMTP delivery, redirects, reset expiry/reuse and subsequent login were not verified in this snapshot. | Retest with authorized accounts and verify email receipt, callback URL, expiry, blocked-account behavior and login. Do not claim the regression gate passed. |
| P1 | HR salary, birth-date and Job History permissions must remain consistent across routes, API payloads and database access. | Gabriel + Marco | Local Developer code and DB contracts exist; S3 DBA migrations are not merged. Employee records are sensitive. | Keep Birth Date Admin/Superadmin-only; require `view_job_history` for history/current-position/salary reads; run direct-request and hosted RLS checks before release. |
| P1 | Job History uniqueness and parent-child locking depend on S3-DBA-02/04. | Marco | One history row per Employee/effective date and two-session HR parent races pass on disposable PostgreSQL; local drafts are not integrated. | Merge/review DB contracts before production or final acceptance. Local developer work can use the documented contracts. |
| P1 | Employee soft-delete race evidence is local but not integrated for S3-DEV-05 #116 / S3-DBA-04 #117. | Gabriel + Marco | The 2026-12-01 DEV-05 audit asked for DBA confirmation that child-reference rules cover writes racing with Employee soft delete. The separate DBA report records Employee/Department/Job parent-race checks passing on a disposable clone, but both issues and task branches remain open/unpublished. | Confirm the DBA result covers the reviewed DEV-05 head and attach the evidence before accepting either task. |
| P1 | Figma and actual-screen usability acceptance are incomplete. | Elish | Local UIX-01–04 HTML artifacts exist. Figma Team Starter file cap and MCP call limit prevented a Figma artifact; UIX-05 #108 requires actual built-screen usability evidence. | Elish reviews/imports the local work through an approved Figma path and performs the real UIX-05 review. Does not block local implementation; blocks UIX acceptance. |
| P1 | Sales, Payment, Reports and Audit depend on HR, Customer/Product and DB contracts being integrated together. | Gabriel + Marco | Existing local reports record the S3/S4 Developer preview at 343 tests/build, focused S4 Developer tests at 40/40, and a fresh 33-migration PostgreSQL replay with SQL/concurrency/backup-restore checks passing. Those checks were not rerun for this snapshot; task branches and DBA drafts remain unpublished. | Rebuild the intended combined preview after owner PRs merge, include the DBA migrations, verify exact PR heads, and rerun affected SQL/API/build checks. S4 development may continue locally; real release remains gated. |

## S4 start decision

**Local S4 implementation is not blocked.** The issue branches and a local Developer preview exist, and the tested PostgreSQL upgrade order includes S3-DBA-06 between S4-DBA-01/S4-DEV-01 and S4-DBA-02–05. **Production release and Sprint 3/4 acceptance remain blocked** by open S2/S3 handoffs, Tester evidence, owner PR reviews, hosted Supabase/Auth/RLS verification and deployment confirmation.

## Owner follow-up

- Zuriel: reconcile #142/#134 carryover, review this snapshot alongside S3-SM-03, and confirm S3/S4 release gates from actual evidence.
- Laurence: publish the six S2 Tester outcomes and six S3 Tester deliverables independently.
- Marco and Gabriel: verify the hosted Supabase/Vercel chain and the authentication flows before release sign-off.
- Elish: complete the Figma handoff and actual UIX-05 review when the approved design path is available.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- Of the 22 published Sprint 3 task PRs counted above, every one except S3-DEV-01 #198 (that is, #207–#227) was **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. Only #198 stayed open.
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
