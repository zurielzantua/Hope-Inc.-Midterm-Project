# Sprint 2 Carryover Prioritization for Sprint 3

Issue: [#129 — Re-prioritize any Sprint 2 carryover](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/129)

Owner: Scrum Master · Zuriel
Snapshot: 2026-12-02
State: **Draft; S2-SM-05 #134 remains open**

**GitHub check (2026-12-02):** Issue #129 remains open; no PR exists for S3-SM-02. Sprint 2 carryover issues #142 and #134 and Tester PRs #199–204 also remain open.

## 2026-12-05 publication update

The Sprint 3 implementation branches are now published for owner review: Developer #198 and #213–#219, DBA #207–#212, UI/UX #220–#223, and this Scrum Master branch. None is merged. Developer #213–#219 remain a temporary stack on `s3/dev-01` (#198).

Sprint 2 carryover is unchanged: #142 has a clean replacement PR (#205), #134 remains open, and Tester PRs #199–#204 remain open. The 2026-12-02 register below is preserved as the historical snapshot; the carryover priorities still apply.

This register separates unfinished Sprint 2 acceptance from the 30 planned Sprint 3 tasks. Carryover does not increase the Sprint 3 task count, and no Tester deliverable is reassigned.

## Priority and disposition

| Priority | Carryover | Verified GitHub state | Owner | Disposition and Sprint 3 impact |
|---|---|---|---|---|
| P0 · integration | S2-SM-04 #142 | Issue open. PR #177 is merged into `s2/sm-03`, not `setup/initial-project-structure`. | Zuriel | Recover/publish the task-only deliverable to integration, then reconcile velocity/burndown. Do not count #177 as integrated Sprint 2 work. Blocks S2 closure and S3-SM-05 handoff; does not block independent local HR implementation. |
| P0 · acceptance | S2-SM-05 #134 | Issue open; depends on SM-04, Tester results and actual Sprint 2 evidence. | Zuriel | Complete only after the real merge/test record exists. Do not fabricate review, retrospective or acceptance. The current S3-SM-01 board remains draft until this handoff is reconciled. |
| P0 · regression/security | S2-TST-05 #136, PR #201 | Open; review required; Tester reports 35 cases: 26 pass, 5 partial, 2 blocked, 2 not run. Email delivery is blocked in that report. | Laurence | Complete the remaining regression/hosted checks, especially invitation/reset delivery. Keep release sign-off open until actual mailbox and callback evidence exists. |
| P0 · authorization | S2-TST-04 #140, PR #204 | Open; review required; Tester reports 20 granted-path and 9 denied-path cases passed; RTS-30 is not run, RTS-31 partial, hosted RLS pending. | Laurence | Complete the remaining Admin/User matrix and DB RLS checks. S3 HR must retain its separate `view_job_history` authorization. |
| P1 · data integrity | S2-TST-03 #143, PR #200 | Open; review required; Tester reports 18 cases: 12 pass, 4 partial, 2 blocked; trigger execution is blocked in the Tester environment. | Laurence | Resolve the test-environment block and finish delete/restore verification. Local DBA race tests are additional engineering evidence, not Laurence's sign-off. |
| P1 · product pricing | S2-TST-02 #149, PR #203 | Open; review required; Tester reports 14 Product and 14 Price History cases, 11 pass / 2 partial / 1 blocked in each group. | Laurence | Complete create/reload and historical-row comparisons. Developer/DBA implementation PRs are merged; no new code issue is assigned without a reproduced defect. |
| P1 · customer workflows | S2-TST-01 #156, PR #202 | Open; review required; Tester reports 22 cases: 16 pass, 5 partial, 1 blocked. | Laurence | Complete approved live-role checks; use any published defect evidence to open a scoped correction for its implementation owner. |
| P1 · defects | S2-TST-06 #135, PR #199 | Open; review required; Tester reports 134 cases: 105 pass, 19 partial, 7 blocked, 3 not run; no confirmed fix was recorded. | Laurence | Preserve the report's actual dispositions. The S1 password observations were not reproduced in its recorded run; hosted delivery/reset verification remains open. |

## Resolved code work versus remaining verification

- GitHub currently reports the S2 Developer PRs #178–185, DB Admin PRs #186–188/#190/#191/#193, UIX PRs #168–170/#172–174, and SM PRs #166/#175/#176 as merged to the integration branch. Duplicate DBA-05 PR #189 remains superseded/closed.
- S2 product current-price and database query code is already integrated through #185/#191. The carryover is Tester verification and hosted environment confirmation, not a duplicate implementation task.
- Read-only Supabase dashboard evidence from 2026-11-29 showed the hosted migration history ending at `20261122134849 s2_dba_06_batch_product_prices_as_of`; the Vercel production Supabase reference was not matched in that check. Treat hosted migration parity, Auth/RLS behavior and SMTP delivery as release-verification gates owned by Marco/Gabriel, not as proof that the local implementation failed.
- The six Tester issues remain exclusively Laurence's work. PRs #199–204 have successful Vercel checks but remain open with `REVIEW_REQUIRED`; the counts above are copied from their current descriptions, not generated by this coordinator. None is considered merged or fully accepted here.

## Sprint 3 schedule impact

- Continue Department, Job, Employee and Job History engineering against the validated local contracts. The S3 Developer branches and disposable S3→S4 SQL preview show local implementation progress; that does not close S2 carryover.
- Reserve integration/release sign-off time for the S2-SM-04 recovery, S2 Tester results, hosted Auth/migration checks, and any fixes they identify.
- Keep the original Sprint 3 plan at 30 tasks. Track carryover separately and link each actual correction to its owning issue/PR.
- S3-SM-02 remains a local draft until S3-SM-01 #133 and the S2-SM-05 #134 handoff are reviewed by Zuriel. S3-DEV-01 PR #198 is open to integration with Vercel checks successful and review required; no S3 task PR is merged.

## Evidence boundary

GitHub issue/PR state was refreshed on 2026-12-02. The read-only Supabase dashboard evidence remains dated 2026-11-29. Tester counts are relayed from the open PR descriptions; this register does not independently execute, approve or accept the Tester tasks. It does not claim full Tester acceptance, hosted authentication success, production migration application or final website verification.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- The S2-SM-04 replacement PR #205 and the S3 task PRs #207–#227, cited above as open, were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. S2-SM-04 is now in PR #264 and S2-SM-05 in PR #267. Both are open and unmerged.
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
