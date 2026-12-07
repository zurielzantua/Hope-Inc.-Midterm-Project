# S4-SM-05 Final Review, Retrospective, and Project Report

- **Issue:** [#74 — Final review, retrospective and project report](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/74)
- **Owner:** Scrum Master · Zuriel
- **Snapshot:** 2026-12-02
- **State:** Evidence-based draft; not a final review, retrospective, or release approval.

## Sprint 4 status

GitHub was checked on 2026-12-02: issue #74 remains open. All 30 Sprint 4 issues remain open. No S4 task PR is open, merged, or integrated, and no PR exists for S4-SM-05. Local implementations and test previews are evidence of preparation only.

| Role | Original task issues | Local evidence | Remaining acceptance |
|---|---|---|---|
| Developer · Gabriel | [DEV-01 #99](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/99), [DEV-02 #93](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/93), [DEV-03 #90](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/90), [DEV-04 #89](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/89), [DEV-05 #87](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/87), [DEV-06 #86](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/86), [DEV-07 #83](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/83), [DEV-08 #77](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/77) | Eight S4 task commits are present in local branches. The combined S3/S4 Developer preview at `9be7a60a9d8634f0279051084ae3a8767201f90e` passed 343 Node tests and the production build. | PR isolation is not ready: DEV-01–07 branches carry S3 Developer ancestors, and several also carry preceding S4 Developer commits. Reconstruct/synchronize clean integration-target diffs after S3 and required DBA predecessors merge. DEV-08 is a task-only diff but depends on DBA-04’s audit summary view. |
| DB Admin · Marco | [DBA-01 #102](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/102), [DBA-02 #98](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/98), [DBA-03 #95](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/95), [DBA-04 #91](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/91), [DBA-05 #88](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/88), [DBA-06 #79](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/79) | Fresh local PostgreSQL 17.11 replay applied 33 migrations; S2/S3/S4 SQL suites, S2/S3/S4 concurrency checks, and custom-format backup/restore passed. Detailed DBA-06 evidence is in its local task-worktree report. | At the 2026-12-02 snapshot the branches were unpublished. Current PRs #206 and #236–#240 are open and still need owner review/merge. Hosted status below remains tied to the last recorded check. |
| UI/UX · Elish | [UIX-01 #101](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/101), [UIX-02 #100](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/100), [UIX-03 #97](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/97), [UIX-04 #94](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/94), [UIX-05 #78](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/78) | PNG exports for UIX-01–04 are in their task branches and imported as image nodes in the shared Figma file. | PRs #241–#244 are open design handoffs; UIX-05 #78 remains open without a task PR and still needs Elish’s actual-screen review. Her editor-invite status is from the last recorded check. |
| Scrum Master · Zuriel | [SM-01 #103](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/103), [SM-02 #96](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/96), [SM-03 #84](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/84), [SM-04 #80](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/80), [SM-05 #74](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/74) | Local drafts exist for SM-01–03; SM-02 records the current impediments, SM-03 has a release/demo script, SM-04 has a receipt-only log, and this SM-05 report is a draft. | PR review/merge evidence, actual peer-evaluation receipts, and final Tester disposition remain outstanding. |
| Tester · Laurence | [TST-01 #92](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/92), [TST-02 #85](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/85), [TST-03 #82](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/82), [TST-04 #81](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/81), [TST-05 #76](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/76), [TST-06 #75](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/75) | Exclusively human-owned. No S4 Tester worktree, report, or PR was created or modified here. | All six official tests and final sign-off must come from Laurence; no results are presumed. |

## Verified engineering evidence

- `test/sprint4-integration` HEAD remains `9be7a60a9d8634f0279051084ae3a8767201f90e`; its current working tree also has local uncommitted DBA migrations/tests and the S4-DEV-02 error-mapping fix. It is a local-only preview, not a PR or merge source.
- Existing local validation records report the focused S4 Developer suite passed 40/40 tests across Sales, Sale Details, Payments, Reports, balances, Sale lifecycle, and Audit; the broader Developer preview passed 343/343 Node tests and the production build. These checks were not rerun for this documentation update.
- A fresh disposable PostgreSQL 17.11 replay applied 33 S1–S4 migrations. The separate empty-schema S2-DBA-03 test and 17 populated SQL regression scripts passed on source and restored databases; four concurrency checks passed on each, including the S4-DBA-05 `NOWAIT` migration-lock gate. A 169,421-byte custom-format backup restored with matching core-table counts before a subsequent synthetic gate rerun (SHA-256 `dc0f557be5ac865c9a287adf1c353e70828294a48b6d80201d5c56a81bffac7c`). Counts include synthetic fixtures.
- The report adapter suite passed 7/7. The S4-DBA-03 RPC tests cover the three Top reports; the Product Master List and Employee reports use the existing server-side views and queries.
- These are local engineering checks. They do not prove hosted Supabase Auth, PostgREST/JWT/RLS, SMTP delivery, the live Vercel commit, or production feature visibility.

## Outstanding acceptance and release gates

- **Integration:** S3 prerequisites are not fully merged. The previously published S4 task PRs #206 and #228–#247 are open and unmerged; factual draft PRs #250 (S4-SM-04) and #251 (S4-SM-05) are also open. S4-UIX-05 #78 still has no task PR. Owners must review exact task diffs, preserve the developer stack, obtain teammate approvals, and merge in dependency order. No merge was performed for this update.
- **Database:** The last recorded hosted check (2026-11-30) showed migration history ending at `20261122134849 s2_dba_06_batch_product_prices_as_of`; the project was on the Free plan, without managed backups. Marco and an authorized project administrator must decide on an off-site recovery path and approve any hosted migration. No production change is authorized by this report.
- **Figma and usability:** UIX-01–04 PNGs are imported as image layers in the existing shared Figma file. The Starter three-page cap puts UIX-01 on Page 2 and UIX-02/03/04 as separate layers on Page 3. Elish's editor invite is pending acceptance; she must review the PNG boards and conduct UIX-05 against actual built screens.
- **Tester:** Laurence must execute and publish S4-TST-01–06 (#92, #85, #82, #81, #76, #75), report partial/blocked/not-run cases, and verify fixes.
- **Peer evaluation:** S4-SM-04 #80 has no verified receipts. No shared team collection process was found in accessible project documentation. Zuriel must confirm the approved process, collect the submissions, and keep individual responses restricted.
- **Authentication and deployment:** Reverify invitation/reset email receipt, callback behavior, the Vercel production commit, and the Vercel-to-Supabase project match with authorized test accounts.
- **Sprint 2 carryover:** S2-SM-04 #142 and S2-SM-05 #134 remain open; PR #177 merged into `s2/sm-03`, not integration.

## Proposed integration waves

Current task PRs are published, but remain open and unmerged. This is a dependency-aware human review sequence, not a merge authorization or acceptance.

| Wave | Task PRs | Gate |
|---|---|---|
| S3 prerequisites | DBA #208–#212 (seed #207); Developer #198 and #213–#219; UIX #220–#223; SM #224–#227 | Review DBA migrations in filename order; merge seed #207 after schema exists. S3-DEV-01 #198 awaits the S3-UIX-01 design review, then merge its stacked Developer children one at a time and retarget after each parent. S3-DBA-06 #212 follows S4-DEV-01 #228 in migration order. |
| Sales foundation | S4-DBA-01 #206; S4-DEV-01 #228 | #228 is based on S3-DEV-08; wait for the S3 Developer stack and review the sales-line snapshot contract before integration. |
| Sales details and receipts | S4-DBA-02 #236; S4-DEV-02 #229; S4-DEV-03 #230 | #236 consumes the #206 sales contract. #229 follows #228; #230 follows #229 and still needs the agreed payment authorization. |
| Reports and balances | S4-DBA-03 #237; S4-DEV-04 #231; S4-DEV-05 #232; S4-DEV-06 #233 | #237 supplies report queries; #231 follows #228, #232 follows #231, and #233 follows payment work in #230. |
| Lifecycle and final DB | S4-DBA-05 #239; S4-DEV-07 #234; S4-DBA-06 #240 | Review #239 child guards before #234; #240 rebuild/restore evidence follows the approved migration set. |
| Audit and design acceptance | S4-DBA-04 #238; S4-DEV-08 #235; UIX #241–#244; UIX-05 #78 (no task PR) | #238 precedes #235. UIX handoffs #241–#244 are not owner usability acceptance; #78 requires review of actual built screens. |
| Human closeout | SM #245–#247; S4-SM-04 #80 and S4-SM-05 #74 (no task PR); Tester #92/#85/#82/#81/#76/#75 | Verified restricted peer receipts and Laurence’s actual test/fix disposition precede the final Scrum Master report. Do not infer meeting findings or release acceptance. |

After each actual prerequisite merge, refresh the dependent branch from `setup/initial-project-structure`, inspect the issue-only diff, rerun affected tests/builds, and recheck CI. Do not merge the local `test/sprint4-integration` preview.

## Retrospective record

No meeting minutes, attendance, peer feedback, final velocity, or retrospective conclusions are present in the repository/GitHub records reviewed. Private or off-repository evidence remains unknown. Complete this section only after the actual Sprint 4 review and peer-evaluation process.

## Release decision

**NOT READY for final integration, acceptance, or production demonstration.** At the 2026-12-02 snapshot, task branches were unpublished. As of the 2026-12-05 addendum, current S4 PRs remain open and unmerged; hosted checks, Elish’s actual-screen UIX-05 review, peer receipts, and human Tester evidence remain outstanding.

## Factual evidence addendum — 2026-12-05

Prepared by `gabrielzantua` for Zuriel’s review. This updates public PR/issue and local candidate facts only; it is not the final Sprint 4 review, retrospective, Tester acceptance, or release approval.

- Issue [#74](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/74) remains open with no issue comments. Before these factual documentation PRs, the 21 published S4 task PRs were open and unmerged: DBA #206 and #236–#240; Developer #228–#235; UIX #241–#244; Scrum Master #245–#247. This supersedes the 2026-12-02 snapshot’s statement that no S4 task PR existed. S4-SM-04 draft PR #250 records receipt status but not verified receipts; S4-UIX-05 #78 still has no task PR. This evidence-only draft is not final acceptance.
- The isolated application candidate is `local/sprint3-4-integration-candidate-20261205` at `fab2dba5674e741b2f84a51840359c9291079d19`. It includes all 28 current S3/S4 DBA and Developer PR heads, including corrected S3-DBA-04 #211; it remains a local preview, not the integration branch. Candidate validation passed 345 Node tests, TypeScript, the Webpack build, and `git diff --check`; after normal local `npm ci`, the default Next.js 16.4.6/Turbopack production build passed too.
- A production browser pass showed the public homepage at desktop and 390px mobile (no horizontal overflow); direct unauthenticated HR and Sales visits returned to `/`. No approved role account or supported first-Superadmin bootstrap was available, and local Supabase could not start on this laptop; the actual Sales, Payments, Reports, Audit, and HR role-specific screens remain unreviewed.
- The corrected #211 migration passed a fresh 33-migration PostgreSQL 17.11 replay and the 17 S2/S3/S4 DBA SQL scripts, targeted concurrency/RLS checks, and local logical backup/restore. This does not establish hosted Supabase Auth/PostgREST behavior, hosted backup, production deployment, or production readiness.

Laurence’s official S4-TST-01–06 disposition, verified restricted peer receipts through #80, Elish’s actual-screen usability disposition, actual review/retrospective minutes and conclusions, and Zuriel’s release decision remain outstanding. The prior **NOT READY** disposition remains; this addendum does not close #74 or authorize release.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- The S4 task PRs cited above as open (DBA #206 and #236–#240, Developer #228–#235, UI/UX #241–#244, Scrum Master #245–#247) and the draft PRs #250 (S4-SM-04) and #251 (this task) were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. The integration-wave table above still describes the dependency order, but its PR numbers are obsolete. See the S4-SM-03 release checklist for the current merge order.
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
