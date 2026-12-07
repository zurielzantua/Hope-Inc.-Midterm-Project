# S3-SM-05 Sprint 3 Review, Retrospective, and Project Report

**Issue:** [#104 — Sprint 3 review and retrospective report](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/104)
**Owner:** Scrum Master · Zuriel
**Snapshot:** 2026-12-02
**State:** Evidence-based draft; Sprint 3 is not accepted or closed.

## Original 30-task reconciliation

GitHub was checked on 2026-12-02: issue #104 remains open. All 30 Sprint 3 issues remain open. PR #198 for S3-DEV-01 is the only S3 task PR found; it targets `setup/initial-project-structure`, is open and mergeable, has successful Vercel checks, and still requires review. No S3 task is merged, and no PR exists for S3-SM-05. Local validation and hosted-service observations below retain their recorded dates and were not refreshed for this update.

| Role | Original task issues | Local evidence | Remaining acceptance |
|---|---|---|---|
| Developer · Gabriel | [DEV-01 #130](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/130), [DEV-02 #127](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/127), [DEV-03 #123](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/123), [DEV-04 #119](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/119), [DEV-05 #116](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/116), [DEV-06 #114](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/114), [DEV-07 #111](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/111), [DEV-08 #107](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/107) | Eight local task commits are included in `test/sprint4-integration`. [PR #198](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/198) publishes DEV-01 only. | Seven Developer tasks have no PR; all eight require independent review and integration. The composite preview is not a task PR. |
| DB Admin · Marco | [DBA-01 #132](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/132), [DBA-02 #125](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/125), [DBA-03 #121](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/121), [DBA-04 #117](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/117), [DBA-05 #115](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/115), [DBA-06 #109](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/109) | Six local migration/seed/test/recovery drafts have disposable PostgreSQL evidence. | No S3 DBA PRs exist. Owner review, commit/publication, and hosted role/RLS verification remain. |
| UI/UX · Elish | [UIX-01 #131](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/131), [UIX-02 #128](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/128), [UIX-03 #124](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/124), [UIX-04 #120](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/120), [UIX-05 #108](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/108) | UIX-01–04 have local HTML drafts. | No Figma handoff is verified; UIX-05 requires actual-screen usability review. No S3 UIX PRs exist. |
| Scrum Master · Zuriel | [SM-01 #133](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/133), [SM-02 #129](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/129), [SM-03 #122](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/122), [SM-04 #112](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/112), [SM-05 #104](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/104) | Local planning, carryover, midpoint, velocity/risk, and this final-report draft exist. | No S3 Scrum Master PRs exist. The final report must wait for actual Tester and integration evidence. |
| Tester · Laurence | [TST-01 #126](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/126), [TST-02 #118](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/118), [TST-03 #113](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/113), [TST-04 #110](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/110), [TST-05 #106](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/106), [TST-06 #105](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/105) | Exclusively human-owned; no S3 Tester branch, report or test result was created or changed for this draft. | Laurence must publish all six official results. No Tester pass or sign-off is presumed. |

## Verified engineering evidence

- Worker audit notes dated 2026-12-01 leave follow-ups on S3-DEV-03 #123 (requested Separation Date cleanup not made in its read-only worktree), S3-DEV-05 #116 (DBA confirmation still requested for child writes racing with Employee soft delete), and S3-DEV-06 #114 (12/12 focused Node tests passed; standalone `tsc --noEmit` stopped at TS5033 while attempting to write `tsconfig.tsbuildinfo`). The DEV-06 type check is incomplete, and none of these audit notes closes its GitHub issue.
- A separate DBA report records Employee/Department/Job parent-concurrency checks passing on a disposable clone, and its script includes both parent-first and child-first Employee cases. This is local evidence addressing the DEV-05 audit's DBA request. Because the issues and task branches remain open/unpublished, the owners must confirm the result against the reviewed DEV-05 head before treating it as accepted; this is an integration inference, not a failed test result.
- The existing local S3/S4 Developer preview record for `test/sprint4-integration` at `9be7a60a9d8634f0279051084ae3a8767201f90e` reports 343 passing Node tests and a passing production build. These checks were not rerun for this document update. It is a composite local test branch, not integrated delivery.
- A fresh disposable PostgreSQL 17.11 replay applied 33 S1–S4 migrations in order. S2/S3/S4 DBA SQL checks, parent-child concurrency checks, and custom-format backup/restore passed. This used local Auth/JWT compatibility shims and is not hosted Supabase verification.
- Hosted Supabase inspection on 2026-11-30 showed the `Hope Inc.` project on `main`/PRODUCTION, Free plan, latest migration `20261122134849 s2_dba_06_batch_product_prices_as_of`, and no S3/S4 migrations. Free has no managed backups; Vercel-to-Supabase project identity remains unmatched.
- No hosted migration, deployment, or production-data change was performed.

## Sprint 2 carryover and Sprint 4 entry gate

- S2-SM-04 #142 and S2-SM-05 #134 remain open. PR #177 merged into `s2/sm-03`, not integration. Six S2 Tester PRs #199–204 are open with partial, blocked, or unrun cases; they are not counted as accepted results.
- The Employee current-position, Job History, permissions, and privacy implementations are locally available, but S3 PR integration and hosted RLS/auth verification are not complete.
- S4 may continue locally as authorized, but its Sales and Reports integration depends on the S3 Employee query and authorization contracts being reviewed and merged.
- No calendar sprint start, velocity points, review meeting, attendance, or team feedback was supplied. Issue-count velocity is therefore reported as 0 merged tasks, not as a completion-rate forecast.

## Retrospective record

No meeting minutes, peer feedback, or retrospective discussion were supplied in the reviewed project records. Evidence-based observations only: local Developer implementation and database checks are recorded; PR #198 is awaiting review; the remaining S3 tasks have no PRs; Figma/actual-screen review and Tester evidence are pending; hosted migration and RLS state are unverified. Do not turn these observations into attributed meeting findings.

## Decision

**NOT READY for Sprint 3 acceptance or the HR handoff to Sprint 4.** No S3 task is integrated, Tester results are absent, Figma and usability acceptance are incomplete, and hosted database/RLS behavior has not been verified. This evidence-based draft is prepared by `gabrielzantua` for Zuriel’s review; it does not claim Scrum Master, Tester, or UIX-owner acceptance.

## Factual evidence addendum — 2026-12-05

Prepared by `gabrielzantua` for Zuriel’s review. This addendum refreshes public issue/PR and local engineering facts only; it is not Scrum Master acceptance or Tester/UIX sign-off.

- Issue [#104](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/104) remains open with no issue comments. Before this evidence-only draft, the published S3 task PRs were open and unmerged: Developer #198 and #213–#219; DBA #207–#212; UIX #220–#223; Scrum Master #224–#227 (22 PRs, not the single PR #198 stated in the 2026-12-02 snapshot). This documentation does not supply Scrum Master acceptance.
- The updated isolated candidate is `local/sprint3-4-integration-candidate-20261205` at `fab2dba5674e741b2f84a51840359c9291079d19`; it includes current published S3/S4 DBA and Developer heads, but is not the agreed integration branch. Candidate validation passed 345 Node tests, TypeScript, the Webpack build, and `git diff --check`; after a normal local `npm ci`, the default Next.js 16.4.6/Turbopack production build also passed. This shows the earlier resolution failure was specific to the external `node_modules` symlink, not reproduced with a normal installation.
- Corrected S3-DBA-04 PR #211 is published at `74c0227`. On the corrected migration, a fresh PostgreSQL 17.11 33-migration replay, populated upgrade/count comparison, all 17 S2/S3/S4 DBA SQL regressions, targeted parent/child concurrency and RLS checks, and a local logical backup/restore round-trip passed. These checks used local Auth shims and do not verify hosted Supabase.
- The candidate production browser pass covered only the public `/` page at desktop and 390px mobile, plus unauthenticated redirects from HR and Sales routes. No approved role accounts or supported first-Superadmin bootstrap were available, and local Supabase could not start on this laptop; this is not the S3-UIX-05 actual-screen review or a signed-in Tester run.

Actual review minutes, attendees, team conclusions, Laurence’s official S3 Tester results, Elish’s design/usability disposition, and hosted Auth/RLS evidence remain owner-supplied. The prior **NOT READY** disposition therefore remains; this addendum does not close #104 or certify the Sprint 4 handoff.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- The S3 task PRs listed in the 2026-12-05 addendum (Developer #213–#219, DBA #207–#212, UI/UX #220–#223, Scrum Master #224–#227), and this task's own draft PR #249, were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. Only S3-DEV-01 #198 stayed open.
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
