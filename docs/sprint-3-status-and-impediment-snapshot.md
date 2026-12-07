# Sprint 3 Status and Impediment Snapshot

Issue: [#122 — Mid-sprint check and impediment log](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/122)

- **Owner:** Scrum Master · Zuriel
- **Snapshot:** 2026-12-02
- **State:** Evidence snapshot draft; not a meeting record or acceptance decision

**GitHub check (2026-12-02):** Issue #122 remains open; no PR exists for S3-SM-03. All 30 Sprint 3 issues remain open. S3-DEV-01 PR #198 is still the only S3 task PR; it is open and review-required.

## 2026-12-05 publication update

Since the 2026-12-02 snapshot, 18 S3 implementation PRs have been published for review and this Scrum Master branch is published too. The earlier snapshot below is preserved as history.

| Role | Published task PRs | Merged |
|---|---|---:|
| Developer · Gabriel | #198, #213–#219 (temporary stack) | 0 |
| DB Admin · Marco | #207–#212 | 0 |
| UI/UX · Elish | #220–#223 (local HTML handoffs; Figma still blocked) | 0 |
| Scrum Master · Zuriel | #133, #129, #122, #112 branches | 0 |
| Tester · Laurence | None created here | 0 |

Validation for the published Developer stack: 68/68 `s3-dev*` Node tests and a passing `npm run build`. Validation for the DBA work: fresh 33-migration PostgreSQL 17.11 replay, S3-DBA-01/02/03/04/05/06 SQL checks, and the S3-DBA-04 parent-concurrency script passed. These are local engineering results, not Tester acceptance or hosted verification. Owner review and final merge remain external gates.

## Progress against the original 30 tasks

| Role | Planned | Local preparation observed | GitHub PRs / merged tasks |
|---|---:|---|---|
| Developer · Gabriel | 8 | S3-DEV-01–08 have local task commits; included in the S3/S4 Developer preview. | PR #198 for S3-DEV-01 is open to integration, Vercel-successful and mergeable, but review is required. No S3 task PR is merged. The other seven Developer PRs are not open. |
| DB Admin · Marco | 6 | S3-DBA-01–06 have local migration/seed/test/recovery drafts. Disposable PostgreSQL checks passed in the recorded order. | No S3 DBA PR is open or merged. Owner review/publication pending. |
| UI/UX · Elish | 5 | S3-UIX-01–04 have local HTML drafts; S3-UIX-05 actual-screen review is outstanding. | No S3 UIX PR is open or merged. Figma acceptance is not met by local HTML. |
| Scrum Master · Zuriel | 5 | S3-SM-01–04 are local draft documents; this S3-SM-03 is also a draft. | No S3 Scrum Master PR is open or merged. S3-SM-05 is evidence-dependent. |
| Tester · Laurence | 6 | Human-owned; no Tester branches, test cases or reports were created or modified here. | No S3 Tester PR is open or merged. Human test evidence remains pending. |

The existing local validation record for the Developer preview `test/sprint4-integration` at `9be7a60a9d8634f0279051084ae3a8767201f90e` reports 343 automated tests and a passing production build. A separate local report records a disposable PostgreSQL S3→S4 migration/restore check. These prior engineering results were not rerun for this snapshot and are not S3 PR merges or Tester acceptance.

## Recent worker audit evidence (2026-12-01)

- **S3-DEV-03 #123:** A requested Separation Date UI cleanup was not made because the worktree was read-only; the audit reports no files changed.
- **S3-DEV-05 #116:** The audit found no verified branch-local code fix. Source-level checks and focused suites passed, but it still asks DB Admin to verify that HR child-reference rules cover writes racing with Employee soft delete.
- **S3-DEV-06 #114:** The focused Node suite passed 12/12. Standalone `tsc --noEmit` stopped at TS5033 when incremental mode tried to write `tsconfig.tsbuildinfo`; type validation for that task remains incomplete.
- The separate DBA report records Employee, Department and Job parent-concurrency checks passing on a disposable clone; its script includes both parent-first and child-first Employee cases. This is local evidence addressing the DEV-05 audit's DBA request, but it is not an issue-linked or merged result. The owners must confirm the tested scope against the reviewed DEV-05 and DBA-04 heads before acceptance.

## Current impediments and next actions

| Priority | Impediment | Owner | Impact | Proposed target |
|---|---|---|---|---|
| P0 | S2-SM-04 #142 remains open; PR #177 merged into `s2/sm-03`, not the integration branch. | Zuriel | S2 velocity and S3 handoff cannot be treated as integrated. | Recover/publish the clean task diff before S3-SM-05 #104, planned Day 10. |
| P0 | S2-SM-05 #134 remains open and depends on actual S2 Tester/PR evidence. | Zuriel | Sprint 2 closure and the S3 backlog disposition are not finalized. | Reconcile before S3-SM-05 #104, planned Day 10. |
| P0 | Six S2 Tester PRs #199–204 are open with partial/blocked/not-run cases in their descriptions. | Laurence | Inherited customer/product/permission/regression acceptance is incomplete. | Publish dispositions and any fix-verification results before S3-SM-05 Day 10; do not transfer Tester work. |
| P0 | Hosted Supabase/Vercel project identity, S3/S4 migration state, hosted RLS and SMTP delivery remain unverified. | Marco + Gabriel / deployment owner | Local SQL/build success does not prove hosted readiness. | Verify before hosted HR/Sales demo or any production migration. No calendar date assigned until access/approval is available. |
| P1 | Figma Team Starter file capacity and MCP call limit block Figma file creation/editing; local UIX-01–04 HTML drafts exist. | Elish | Figma-specific design review/acceptance remains open. | Choose an approved Figma handoff before UIX-04 acceptance (plan Day 5); local HTML is not Figma completion. |
| P1 | UIX-05 #108 requires actual built HR screens, authenticated review and genuine screenshots. | Elish | Usability findings and resolution status are unverified. | Review after the HR screens are available, planned Day 9. |
| P1 | HR data privacy depends on the `view_job_history` gate, manager-only birth-date visibility, and per-action rights at every server boundary. | Gabriel + Marco | Unauthorized salary/history/birth-date exposure would block release. | Keep protected fields out of unauthorized payloads; recheck in Tester and hosted role tests before sign-off. |
| P1 | S3-SM-01 #133 and S3-SM-02 #129 remain local drafts pending owner review and the S2 carryover decision. | Zuriel | The official sprint board and carryover disposition are not yet accepted. | Review before final S3 dependency/velocity reporting. |

## Database and privacy status

- S3-DBA-01–04 were exercised on a disposable PostgreSQL clone; S3-DBA-05 HR seed data was tested from the full seed file against an empty-data schema snapshot; S3-DBA-06 indexes/backup were tested locally.
- The S3-DBA-06 migration version `20261129165339` sorts after S4-DBA-01/S4-DEV-01 and before S4-DBA-02–05. The final rebuild manifest must keep that ordering.
- Salary and Job History remain restricted by `view_job_history`; Birth Date is Admin/Superadmin-only under the operator-approved decision. No hosted Supabase Auth/PostgREST/RLS verification is claimed.
- No hosted migration, production data change, S3 PR approval or merge was performed in this snapshot. PR #198 remains open and review-required.

## Evidence boundary

This is a dated source/branch/status snapshot for Zuriel to review, not a record of a Scrum meeting, team attendance, peer feedback or finalized midpoint decision. GitHub states are current as of 2026-12-02; local validation and external-platform observations retain their recorded dates. It reports local prepared work separately from PR publication, integration and acceptance.

## 2026-12-07 correction

Rechecked with GitHub on 2026-12-07. The 2026-12-05 publication update above is no longer accurate:

- The S3 task PRs listed in the 2026-12-05 table (#207–#219 and #220–#223), and the S3 Scrum Master PRs #224–#227, were all **closed without merging** on 2026-12-05. So was every other PR from #205 through #251. GitHub does not record a reason. None of that work was integrated.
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
