# Sprint 4 Status and Impediment Snapshot

Issue: [#96 — Mid-sprint check and impediment log](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/96)

- **Owner:** Scrum Master · Zuriel
- **Snapshot:** 2026-12-02
- **State:** Evidence snapshot draft; not a meeting record or release approval

**GitHub check (2026-12-02):** Issue #96 remains open; all 30 Sprint 4 issues remain open, and no S4 task PR was found. S3-DEV-01 PR #198 remains open and review-required.

## 2026-12-05 publication update

This dated update supersedes the "no S4 PR" state in the 2026-12-02 snapshot below.

- Published S4 task PRs: Developer #228–#235, DBA #206/#236–#240, UI/UX #241–#244, Scrum Master #103/#96/#84. None is merged.
- S4-DEV-01 is based on `s3/dev-08`; the other S4 Developer PRs use documented temporary stack bases until the S3 stack merges.
- Local validation: S4 per-branch suites passed (7/14/21/13/14/24/26/4); builds passed on DEV-01, DEV-05, DEV-07 and DEV-08. DBA: fresh 33-migration replay plus SQL/concurrency checks passed.
- Still open: S4-TST-01–06, S4-UIX-05, S4-SM-04, S4-SM-05. Hosted Supabase/Auth/RLS and deployment identity remain unverified.
- Release decision is unchanged: **not ready**.

## Current task/PR state

GitHub was queried on 2026-12-02. All 30 Sprint 4 issues below are open, and no Sprint 4 task PR is open, merged, or otherwise present in the repository PR list. No Sprint 4 task is integrated.

| Role / owner | Sprint 4 issues | Local state observed | GitHub state |
|---|---|---|---|
| Developer · Gabriel | [#99 DEV-01](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/99), [#93 DEV-02](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/93), [#90 DEV-03](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/90), [#89 DEV-04](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/89), [#87 DEV-05](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/87), [#86 DEV-06](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/86), [#83 DEV-07](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/83), [#77 DEV-08](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/77) | Eight local task branches with commits; S4-DEV-02 also has an uncommitted safe conflict mapping for the database no-effective-price race. Combined local test preview is `test/sprint4-integration` at `9be7a60a9d8634f0279051084ae3a8767201f90e` plus uncommitted DBA/test overlays. | All eight issues open; no S4 PR. S3-DEV-01 [PR #198](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/198) is open to integration, mergeable, Vercel-successful, awaiting review. |
| DB Admin · Marco | [#102 DBA-01](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/102), [#98 DBA-02](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/98), [#95 DBA-03](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/95), [#91 DBA-04](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/91), [#88 DBA-05](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/88), [#79 DBA-06](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/79) | DBA drafts now include historical price snapshots, payment amount constraints, RPC permission assertions, child-lock gate and current rebuild/restore evidence. All remain local and uncommitted. | All six issues open; no S4 PR. Marco review and owner publication remain pending. |
| UI/UX · Elish | [#101 UIX-01](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/101), [#100 UIX-02](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/100), [#97 UIX-03](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/97), [#94 UIX-04](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/94), [#78 UIX-05](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/78) | PNG exports for UIX-01–04 are in their local task branches and imported as image layers in the shared Figma file. UIX-05 still needs review of actual built screens. | All five issues open; no S4 PR. Elish's editor invite is pending acceptance; actual-screen usability review remains outstanding. |
| Scrum Master · Zuriel | [#103 SM-01](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/103), [#96 SM-02](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/96), [#84 SM-03](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/84), [#80 SM-04](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/80), [#74 SM-05](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/74) | SM-01 planning and SM-03 release/demo drafts exist locally; this SM-02 snapshot is uncommitted. | All five issues open; no S4 PR. SM-04 peer evaluations and SM-05 final report require actual evidence. |
| Tester · Laurence | [#92 TST-01](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/92), [#85 TST-02](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/85), [#82 TST-03](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/82), [#81 TST-04](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/81), [#76 TST-05](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/76), [#75 TST-06](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/75) | Human-owned. No Tester branch, report, test result, or worktree was created or changed for this snapshot. | All six issues open; no S4 Tester PR or result was observed. No pass or sign-off is assumed. |

## Validated local evidence

- The existing local preview validation record dated 2026-11-30 reports `node --test tests/*.test.mjs` passed 343/343 and `npm run build` passed, including TypeScript, with the React 18 deprecation warning under Next.js 16; it also records that `npm test` is not defined. These checks were not rerun for this 2026-12-02 status refresh.
- A fresh disposable PostgreSQL 17.11 replay applied all 33 S1–S4 migrations in timestamp order and loaded deterministic synthetic seed data. The separate S2-DBA-03 empty-schema test passed.
- All 17 populated S2/S3/S4 SQL regression scripts passed on source and restored databases. Four source and four restored concurrency checks passed, including the S4-DBA-05 NOWAIT migration-lock gate.
- The S4-DBA-03 report test now selects a date window after the existing maximum Sale date, avoiding collisions with seeds and concurrency fixtures. The focused S4 report adapter suite passed 7/7.
- A 169,421-byte custom-format backup restored successfully with `pg_restore --exit-on-error`; core-table counts matched before the final restored lock-gate fixture rerun. Archive SHA-256: `dc0f557be5ac865c9a287adf1c353e70828294a48b6d80201d5c56a81bffac7c`. Exact migration sequence and counts are in the DBA-06 evidence draft.
- These results are local and do not establish hosted Supabase Auth, PostgREST/RLS, SMTP delivery, Vercel deployment identity, or production migration state.

## Impediment and risk register

Interpretation: **Release risks** prevent calling the project integrated or ready for a live demonstration, but do not prevent independent local work. **Ordinary unfinished work** keeps its task open but is not by itself a release risk.

| Class | Risk / affected task | Owner | Required handoff | Effect |
|---|---|---|---|---|
| Release | No S4 PRs, reviews, or merges yet; applies to all 30 linked S4 issues above. | Each role owner; Zuriel coordinates integration | Owners inspect their task branch, submit one task PR per issue, request an independent teammate review, and resolve current checks. | S4 work is not integrated or accepted; local work can continue. |
| Release | Hosted database, Auth/RLS, and deployed-commit compatibility are unverified; [DBA-06 #79](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/79), [DEV-03 #90](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/90), [DEV-08 #77](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/77), [TST-04 #81](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/81). | Marco for DB review; authorized Supabase/Vercel administrators for hosted state; Gabriel for app verification | Confirm project/deployment identities, migration inventory and recovery point; run approved hosted checks before any production operation. | Local PostgreSQL evidence does not establish hosted Supabase or production behavior. |
| Release | Human testing and sign-off are not observed for [TST-01 #92](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/92), [TST-02 #85](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/85), [TST-03 #82](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/82), [TST-04 #81](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/81), [TST-05 #76](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/76), and [TST-06 #75](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/75). | Laurence | Run and publish actual tests on an authorized environment; report defects and evidence. | Sprint acceptance remains pending. Tester work remains exclusively human-owned. |
| Release | First-password/reset email delivery is not freshly verified; [S2-TST-05 #136](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/136) / [PR #201](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/201) remains open with tester evidence. | Gabriel; authorized Supabase administrator for hosted settings; Laurence for official test evidence | Verify invitation/reset receipt and completion using authorized test accounts; do not change production Auth settings without approval. | Do not claim hosted authentication acceptance. |
| Task completion | Figma Starter allows only three pages in this shared file; [UIX-01 #101](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/101), [UIX-02 #100](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/100), [UIX-03 #97](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/97), and [UIX-04 #94](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/94) have PNG exports placed in the existing shared file. [UIX-05 #78](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/78) still needs actual-screen review. | Elish | Accept the pending editor invite; review UIX-01 on Page 2 and the separate UIX-02/03/04 PNG layers on Page 3; then assess actual built screens for UIX-05. | PNG artifacts are present. Owner acceptance, PR publication, and UIX-05 remain open. |
| Project carryover | [S2-SM-04 #142](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/142) and [S2-SM-05 #134](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/134) remain open. [PR #177](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/177) merged into `s2/sm-03`, not integration. | Zuriel | Recover the task-only SM-04 change and finalize SM-05 from actual Tester, PR, and integration evidence. | Not a blocker to local S4 implementation; remains a project-closure gap. |
| Security | HR salary/history access still needs hosted role/RLS verification; [S3-DEV-08 #107](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/107), [S4-DEV-04 #89](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/89), and [S4-DEV-05 #87](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/87) consume sensitive data. | Gabriel and Marco | Verify direct requests, payload minimization, and database policy behavior with authorized roles. | Do not present restricted HR/report data as production-verified. |

## Required gates before live demonstration

- [ ] Confirm README/setup and deployment targets against [SM-03 #84](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/84).
- [ ] Ensure synthetic demo records and role accounts exist in an isolated, authorized environment; see [DBA-06 #79](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/79); do not use shared production data.
- [ ] Verify migration ordering for [DBA-01 #102](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/102), [DBA-02 #98](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/98), [DBA-03 #95](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/95), [DBA-04 #91](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/91), [DBA-05 #88](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/88), and [DBA-06 #79](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/79), including S3-DBA-06 migration `20261129165339` between S4-DBA-01/S4-DEV-01 and S4-DBA-02–05.
- [ ] Match Vercel's deployed commit and Supabase project; confirm hosted migration, Auth, rights and RLS state.
- [ ] Review task PR diffs, bases, dependencies, approvals and current checks before manual merges; no S4 PR currently exists.
- [ ] Receive Laurence's actual results for [S4-TST-01 #92](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/92), [TST-02 #85](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/85), [TST-03 #82](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/82), [TST-04 #81](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/81), [TST-05 #76](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/76), and [TST-06 #75](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/75), then disposition reported defects.
- [ ] Confirm the live demo sequence with approved test accounts and fallback data.

## Evidence boundary

This is a dated branch/issue/evidence snapshot for Zuriel to review. GitHub states are current as of 2026-12-02; local validation and hosted-platform observations retain their recorded dates. It does not record a meeting, attendance, peer evaluation, PR review, Tester acceptance, hosted migration, production deployment, or release approval.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- The S4 task PRs listed above (Developer #228–#235, DBA #206 and #236–#240, UI/UX #241–#244, Scrum Master #245–#247) were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. None of that work was integrated.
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
