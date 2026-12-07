# S2-SM-04 — Sprint 2 Velocity and Burndown

> Historical snapshot below: 2026-11-23 (Asia/Manila). A live recheck from 2026-11-25 is appended at the end; retain the original snapshot as history.

**Issue:** [#142 — Update velocity and burndown](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/142)

**Snapshot:** 2026-11-23 (Asia/Manila); GitHub event times below are UTC.

This is an evidence-based, issue-count snapshot. The sprint references do not provide a calendar start date or story-point estimates, so this report does not assign calendar events to sprint days or forecast story-point velocity.

## Completed and reviewed task PRs

| Task | Issue | PR | Approved by | Merged (UTC) | Merge commit |
|---|---:|---:|---|---|---|
| S2-SM-01 | #163 | [#166](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/166) | @gabrielzantua, 2026-11-21 01:47:29 | 2026-11-21 01:48:04 | `48b68df` |
| S2-UIX-01 | #161 | [#168](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/168) | @zurielzantua, 2026-11-21 11:28:04 | 2026-11-21 11:28:12 | `ec31322` |
| S2-UIX-02 | #158 | [#169](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/169) | @zurielzantua, 2026-11-21 14:50:29 | 2026-11-21 14:50:40 | `7bcefc7` |

PR [#170](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/170) merged a PNG wireframe correction for UIX-01. It did not complete another Sprint 2 issue and is not counted as additional velocity.

## Issue-count burndown

The planning board records 30 Sprint 2 issues open at its 2026-11-21 snapshot; its exact capture time is not recorded. Using issue count as the unit:

| Evidence time (UTC) | Merged task | Completed | Remaining of 30 |
|---|---|---:|---:|
| Planning snapshot, 2026-11-21 (time unavailable) | Baseline | 0 | 30 |
| 2026-11-21 01:48:04 | S2-SM-01 #163, PR #166 | 1 | 29 |
| 2026-11-21 11:28:12 | S2-UIX-01 #161, PR #168 | 2 | 28 |
| 2026-11-21 14:50:40 | S2-UIX-02 #158, PR #169 | 3 | 27 |
| 2026-11-21 15:02:38 | UIX-01 image correction, PR #170 | 3 | 27 |
| 2026-11-22 18:02:11 | No additional task PR merged; 20 agent-managed branches are published | 3 | 27 |

Observed count-based throughput is three task PRs merged on 2026-11-21. This is too little history for a reliable completion-rate projection.

## Current task status

GitHub shows 3 of 30 issues closed and 27 open. Twenty agent-managed task branches are published, but no Sprint 2 task PR is open. Branch publication does not count as issue completion. The local tracker separates the 24 agent-managed tasks by state:

| State | Tasks |
|---|---|
| Merged / Done | #163, #161, #158 |
| Published; awaiting owner PR | #162, #160, #159, #157, #155, #154, #153, #152, #151, #150, #148, #147, #146, #145, #144, #142, #141, #139, #138, #137 |
| Not started / blocked on human evidence | #134 |

The six Tester-owned issues—#156, #149, #143, #140, #136, and #135—remain exclusively human-owned; their progress is unknown. No Tester tests or reports are claimed as completed. S2-SM-05 #134 remains blocked on merged task PRs, UIX-05 evidence, and Tester results.

At this snapshot, agent-managed progress is 3 merged, 20 published and awaiting owner PR, and 1 not started. The local-only `test/sprint2-integration` branch is not published. DEV-07 #141 and DEV-08 #137 use clean, task-only remote publication commits; their original composite local commits remain preserved.

For S2-SM-04, the older published `s2/sm-04` reference is preserved because its commit history includes SM-03 updates. The clean issue-only PR branch is `s2/sm-04-pr`, based on `s2/sm-03`.

## Risks to the day-10 review and Sprint 3 entry

- Twenty-seven issues remain open; only three have task-linked, reviewed, merged PRs.
- Twenty issue branches have been published for owner PR creation; they still need owner PRs, teammate reviews, and dependency-ordered Scrum Master merges.
- The current local integration preview `0cff7a82` passed 237/237 Node tests, the production build, and `git diff --check`. A disposable PostgreSQL 17.11 environment passed the recorded DBA-02 through DBA-06 runtime checks. Hosted Supabase Auth/JWT/RLS, hosted migration state, and email delivery remain unverified.
- DEV-07 #141 is stacked on DEV-06 #144 and must not merge until DEV-05 #147 and DBA-02 #155 are integrated. DEV-08 #137 is stacked on DEV-07 and also awaits its listed Developer predecessors and DBA-06 #139.
- Elish’s UIX-04 editor invitation is sent and awaits acceptance. UIX-05 is a synthetic prototype/source review; authenticated production screens were not exercised.
- Tester-owned execution and regression results are outstanding or unknown. Do not count these as passed.
- The sprint calendar start date and story-point estimates are unavailable, so a sprint-day burndown or point-based velocity cannot be calculated from the evidence in hand.

The Sprint 2 review is at risk until remaining task PRs are reviewed and merged, required database and hosted checks are completed by authorized owners, and the Tester’s results are recorded. The available evidence does not establish that the Sprint 3 entry gate is satisfied.

## Live integration checkpoint — 2026-11-25

Rechecked the 30 Sprint 2 issues and merged PRs on 2026-11-25. A task counts as integrated only when its PR base is `setup/initial-project-structure`.

### Task PRs merged into integration

| Task | Issue | PR | Merged (UTC) |
|---|---:|---:|---|
| S2-SM-01 | #163 | [#166](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/166) | 2026-11-21 01:48:04 |
| S2-UIX-01 | #161 | [#168](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/168) | 2026-11-21 11:28:12 |
| S2-UIX-02 | #158 | [#169](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/169) | 2026-11-21 14:50:40 |
| S2-DBA-01 | #162 | [#193](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/193) | 2026-11-23 16:40:19 |
| S2-DEV-01 | #160 | [#178](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/178) | 2026-11-23 16:42:14 |
| S2-DEV-02 | #157 | [#179](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/179) | 2026-11-23 16:44:55 |
| S2-DEV-04 | #150 | [#181](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/181) | 2026-11-23 16:46:34 |
| S2-DBA-03 | #152 | [#187](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/187) | 2026-11-23 16:48:34 |
| S2-DBA-02 | #155 | [#186](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/186) | 2026-11-23 16:51:39 |
| S2-DBA-05 | #146 | [#190](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/190) | 2026-11-23 16:53:15 |
| S2-DBA-06 | #139 | [#191](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/191) | 2026-11-23 16:54:38 |
| S2-DBA-04 | #148 | [#188](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/188) | 2026-11-23 16:57:05 |
| S2-DEV-03 | #154 | [#180](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/180) | 2026-11-23 16:58:38 |
| S2-UIX-03 | #151 | [#172](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/172) | 2026-11-23 17:04:31 |
| S2-UIX-04 | #145 | [#173](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/173) | 2026-11-23 17:06:55 |
| S2-DEV-05 | #147 | [#182](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/182) | 2026-11-23 17:10:27 |
| S2-DEV-06 | #144 | [#183](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/183) | 2026-11-23 17:20:47 |
| S2-DEV-07 | #141 | [#184](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/184) | 2026-11-23 17:26:40 |
| S2-DEV-08 | #137 | [#185](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/185) | 2026-11-23 17:31:50 |
| S2-UIX-05 | #138 | [#174](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/174) | 2026-11-23 17:33:32 |
| S2-SM-02 | #159 | [#175](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/175) | 2026-11-24 02:23:58 |
| S2-SM-03 | #153 | [#176](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/176) | 2026-11-24 02:38:53 |

All 22 task PRs above target the integration branch and GitHub reports an approved review at merge. The issue board shows 22 of 30 issues closed. Unique-task counts are Developer 8/8, DB Admin 6/6, UI/UX 5/5, Scrum Master 3/5, and Tester 0/6. UIX-01 correction PR #170 is an additional merged PR, not another completed task. PR #167 is synchronization-only and is excluded from task delivery counts.

### Updated issue-count burndown

| Evidence date (UTC) | Completed tasks | Remaining of 30 |
|---|---:|---:|
| Planning snapshot, 2026-11-21 (capture time unavailable) | 0 | 30 |
| 2026-11-21 after S2-SM-01 and S2-UIX-01/02 | 3 | 27 |
| 2026-11-23 after 17 additional task PRs | 20 | 10 |
| 2026-11-24 after S2-SM-02 and S2-SM-03 | 22 | 8 |

PR #170 on 2026-11-21 corrected UIX-01 wireframe assets but did not change the completed-task count.

### Outstanding work and Sprint 3 gate

- **S2-SM-04 #142 is not integrated.** PR #177 is marked merged, but its base was `s2/sm-03`. The parent PR #176 had already merged to integration at 2026-11-24 02:38:53 UTC; PR #177 merged to the feature branch at 02:39:14 UTC. The velocity document is absent from integration. A clean integration-based draft is prepared locally; Zuriel must review and publish it.
- **S2-SM-05 #134 remains open.** Its report still needs actual Tester results, unresolved defects, the corrected SM-04 integration, and the final disposition of unfinished work.
- **All six Sprint 2 Tester issues remain open:** #156, #149, #143, #140, #136, and #135. Do not count them as passed or complete.
- No Sprint 2 task PR is currently open. The existing open PR #194 is S1-TST-04, targets `dev`, and is not Sprint 2 work.
- The current Vercel production deployment is Ready on `setup/initial-project-structure` at commit `6f229eb068981691de2440242a7008cd9757ee3c`; the public site returned HTTP 200. This does not verify authenticated module behavior or hosted email delivery.
- Local validation at the same integration baseline passed 237 Node tests, TypeScript checking, and the production build. A disposable PostgreSQL 17 replay and S2 DBA SQL/concurrency tests passed using local Supabase Auth/role shims. Hosted Auth, PostgREST, SMTP, and production RLS behavior were not retested in this checkpoint.

The Sprint 2 review and Sprint 3 entry gate remain incomplete until S2-SM-04 is integrated, S2-SM-05 records the actual Tester evidence and carryover decision, and the required human acceptance is recorded.

## Live integration checkpoint — 2026-11-30

GitHub issues and pull requests were rechecked on 2026-11-30. No task PR has merged into the integration branch since the 2026-11-25 checkpoint.

| Measure | Current evidence |
|---|---|
| Planned Sprint 2 tasks | 30 original issues |
| Unique task PRs merged into integration | 22: Developer 8, DB Admin 6, UI/UX 5, Scrum Master 3, Tester 0 |
| Corrective PRs | UIX-01 correction #170; it does not add another completed task |
| Open Sprint 2 issues | 8: SM-04 #142, SM-05 #134, and Tester #156, #149, #143, #140, #136, #135 |
| Open agent-managed Sprint 2 task PRs | 0 |
| Open Tester PRs | 6: #202, #203, #200, #204, #201, #199; all target `setup/initial-project-structure`, require review, and report successful Vercel and Vercel Preview Comments checks |
| S2-SM-04 integration | Not integrated. PR #177 is merged into `s2/sm-03`; its changes are not in integration. The one-file draft is on local branch `s2/sm-04-integration` at base `6f229eb068981691de2440242a7008cd9757ee3c`; the original addition is staged and this Nov 30 update is unstaged. It is not committed or published. |

The six Tester PRs contain actual partial execution reports. The figures below are transcribed from the PR descriptions; open PRs and green preview checks do not mean the assigned issues are complete or accepted.

| Tester task | PR | Submitted result | Current review / check state |
|---|---:|---|---|
| S2-TST-01 #156 | [#202](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/202) | 22 cases: 16 pass, 5 partial, 1 blocked | Open; review required; Vercel checks successful |
| S2-TST-02 #149 | [#203](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/203) | Product and Price History: 14 cases each; each section reports 11 pass, 2 partial, 1 blocked | Open; review required; Vercel checks successful |
| S2-TST-03 #143 | [#200](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/200) | 18 cases: 12 pass, 4 partial, 2 blocked | Open; review required; Vercel checks successful; trigger execution remains blocked in the submitted report |
| S2-TST-04 #140 | [#204](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/204) | 20 authorized and 9 denied-path cases pass; RTS-30 not run, RTS-31 partial | Open; review required; Vercel checks successful; hosted RLS remains pending |
| S2-TST-05 #136 | [#201](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/201) | 35 cases: 26 pass, 5 partial, 2 blocked, 2 not run | Open; review required; Vercel checks successful; email delivery remains blocked in the submitted report |
| S2-TST-06 #135 | [#199](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/pull/199) | 134 cases: 105 pass, 0 fail, 19 partial, 7 blocked, 3 not run; no verified fixes | Open; review required; Vercel checks successful |

Issue-count burndown remains 22 integrated tasks and 8 remaining. The six open Tester PRs are submitted evidence, but their partial, blocked, and unrun cases remain outstanding; no Tester issue is counted complete here.

### Current day-10 and Sprint 3 entry risks

- S2-SM-04 #142 remains open because PR #177 targeted `s2/sm-03`. Zuriel must review the clean integration-base document, stage its latest contents, publish an issue-linked PR targeting `setup/initial-project-structure`, and obtain teammate review and merge.
- S2-SM-05 #134 remains open. It must use the six submitted Tester reports above, unresolved defects and blocked checks, the actual SM-04 integration, and the final disposition of all eight open issues. It cannot claim Tester acceptance from PR checks alone.
- The six Tester PRs need actual review and resolution of partial/blocked/not-run cases. Their reports are Laurence’s work; no Tester files or branches were changed for this update.
- Local PostgreSQL and application checks recorded above do not establish hosted Supabase Auth, RLS/PostgREST, email delivery, or production deployment behavior. Those remain explicit release gates.

This update is a status record only. It does not record a new review, merge, meeting, deployment, or acceptance event.

## Publication note — 2026-12-07

Rechecked on 2026-12-07. The integration branch `setup/initial-project-structure` is still at `6f229eb`; no further Sprint 2 task PR has merged since the 2026-11-30 checkpoint, so the issue-count burndown remains 22 integrated tasks and 8 remaining.

- This document (staged draft plus the 2026-11-30 update) is now committed on `s2/sm-04`. The diverged local and published `s2/sm-04` histories were reconciled by merge, without rewriting published commits, and the integration branch was merged in so the S2-SM-04 PR targets `setup/initial-project-structure` with a one-file diff. It replaces the mis-based PR #177 for integration purposes.
- S2-SM-05 #134 is published on `s2/sm-05` with its own PR to the integration branch.
- The six Sprint 2 Tester PRs (#199–#204) are still open and unreviewed. They are Tester-owned and are not counted as complete here.

This note records publication only. It does not record a review, approval, merge, meeting or test run.
