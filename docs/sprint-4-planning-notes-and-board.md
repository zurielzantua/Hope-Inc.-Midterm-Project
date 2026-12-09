# Sprint 4 Planning Notes and Board

- **Issue:** [#103 — Sprint 4 planning notes and board](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/103)
- **Owner:** Scrum Master · Zuriel
- **Planned:** 2026-12-02 · **Status updated:** 2026-12-08
- **Sprint length:** 10 working days; day targets follow the revised Sprint Task Plan.

## Sprint goal

Deliver a database-backed Sales flow with effective-date product prices, payment balances, seven read-only reports, and a restricted Superadmin audit viewer. Rebuild and validate the database from migrations, exercise role and data-integrity rules, and prepare a real demonstration. Sprint acceptance depends on Laurence's tests and on the work being merged into `setup/initial-project-structure`.

## Definition of done

- The task's acceptance criteria are met on its issue branch and reviewed by its owner.
- Database changes replay and upgrade in order on a disposable PostgreSQL/Supabase-compatible environment; hosted Supabase behavior is tracked separately.
- The current production build, relevant regression tests, permission checks and available database checks pass on the exact tested commits.
- The task PR targets `setup/initial-project-structure`, has a clean task-specific diff, and receives genuine teammate review.
- Human Tester evidence, hosted verification, migration application and deployment status are recorded as separate acceptance gates.

## Dependency and integration map

1. **Existing data foundation:** Customer/Product and Price History contracts from Sprint 2; Employee and Job History contracts from Sprint 3. Preserve their IDs, active/inactive rules and historical rows.
2. **Sales foundation:** DBA-01 snapshots the active Product price effective on the Sale date when a SalesDetail line is created, then calculates historical line and Sale totals from that stored snapshot. Existing lines without an eligible historical price remain explicitly unpriced. DEV-01 creates/searches headers using valid Customer and Employee references. DEV-02 follows DEV-01 and coordinates with DBA-01, Sprint 2's as-of-price query and UIX-01. The DEV-02 issue explicitly lists those prerequisites.
3. **Payment contract:** DBA-02 supplies transaction and Customer balance views. DEV-03 consumes the transaction balance contract; DEV-06 consumes the Customer balance contract. UIX-02 follows UIX-01 and the Student Guide §4.2 payment requirement. Payment access is Admin/Superadmin only until Payment-specific rights are defined.
4. **Reports:** DBA-03 provides the seven report query contracts using Customer, Product/Price History, Employee/Job History, Sales, SalesDetail and Payment data. DEV-04/05 consume those results. UIX-03 documents filters, result states and Print/Save as PDF behavior.
5. **Audit and lifecycle:** DBA-04 supplies the restricted audit query contract before DEV-08 consumes it. DBA-05 validates Sales child/deletion rules with DEV-02, DEV-03 and DEV-07. DBA-06 replays and verifies the complete migration set after these contracts stabilize.
6. **Quality and closure:** Tester issues are Laurence's. UIX-05 requires built screens. SM-02 through SM-05 use actual issue, PR, review, test and release evidence; no planned event is evidence that it occurred.

## Official task board

| Day | Task | Issue | Owner | Deliverable | Main dependency / coordination |
|---:|---|---:|---|---|---|
| 1 | S4-SM-01 | #103 | Scrum Master · Zuriel | Planning notes and board | S3-SM-05 #104 and accepted Sprint 3 handoff |
| 2 | S4-DBA-01 | #102 | DB Admin · Marco | Sales totals and line amounts | Sprint 2 Product/Price History and SalesDetail schema |
| 2 | S4-UIX-01 | #101 | UI/UX · Elish | Sales list, header and line-item wireframes | S4-SM-01; Student Guide §3.6 |
| 3 | S4-DEV-01 | #99 | Developer · Gabriel | Sales list/search and New Sale header | Customer + Employee contracts; DBA-01; UIX-01 |
| 3 | S4-UIX-02 | #100 | UI/UX · Elish | Payment and balance wireframes | UIX-01; Student Guide §4.2 |
| 4 | S4-DBA-02 | #98 | DB Admin · Marco | Payment balance view | DBA-01; approved Payment access contract |
| 4 | S4-UIX-03 | #97 | UI/UX · Elish | Seven report screens and audit viewer | Guide §3.7; existing audit design |
| 5 | S4-DEV-02 | #93 | Developer · Gabriel | Sale Detail CRUD and as-of unit price | DEV-01; DBA-01; S2-DBA-02; UIX-01 |
| 5 | S4-DBA-03 | #95 | DB Admin · Marco | Seven report queries | Final report definitions and source-table contracts |
| 5 | S4-UIX-04 | #94 | UI/UX · Elish | High-fidelity mockups and handoff | UIX-01/02/03 |
| 5 | S4-TST-01 | #92 | Tester · Laurence | Sales and price-as-of test cases | DEV-01/02 and available test environment |
| 5 | S4-SM-02 | #96 | Scrum Master · Zuriel | Mid-sprint check and impediment log | Actual task/PR status and team updates |
| 6 | S4-DEV-03 | #90 | Developer · Gabriel | Payment recording | DBA-02; approved Admin/Superadmin-only access |
| 6 | S4-DEV-04 | #89 | Developer · Gabriel | Reports part 1 | DBA-03; Employee/Job History permissions |
| 6 | S4-DBA-04 | #91 | DB Admin · Marco | Filterable audit query | Existing audit schema and restricted viewer contract |
| 6 | S4-DEV-06 | #86 | Developer · Gabriel | Transaction and Customer balances | DBA-02 |
| 7 | S4-DEV-05 | #87 | Developer · Gabriel | Reports part 2 | DBA-03; date range and Top N contracts |
| 7 | S4-DBA-05 | #88 | DB Admin · Marco | Sales child/deletion rules | Sales, SalesDetail and Payment write paths |
| 7 | S4-TST-02 | #85 | Tester · Laurence | Payment and balance test cases | DEV-03/06 and DBA-02 |
| 8 | S4-DEV-07 | #83 | Developer · Gabriel | Sales soft delete and restore | DBA-05; Sale/Sale Detail rights |
| 8 | S4-TST-03 | #82 | Tester · Laurence | Seven report test cases | DEV-04/05 and DBA-03 |
| 8 | S4-TST-04 | #81 | Tester · Laurence | Registration-to-reports end-to-end cases | Stable integration and authorized test accounts |
| 8 | S4-SM-03 | #84 | Scrum Master · Zuriel | Release checklist and demo script | Actual feature and verification evidence |
| 9 | S4-DEV-08 | #77 | Developer · Gabriel | Superadmin audit viewer | DBA-04; audit authorization |
| 9 | S4-DBA-06 | #79 | DB Admin · Marco | Final database rebuild, backup and docs | All migration branches and disposable restore environment |
| 9 | S4-UIX-05 | #78 | UI/UX · Elish | Final consistency/usability pass | UIX-04 and built Sales/Reports/Payment/Audit screens |
| 9 | S4-TST-05 | #76 | Tester · Laurence | Full cross-sprint regression | Integrated feature set |
| 9 | S4-SM-04 | #80 | Scrum Master · Zuriel | Peer evaluation coordination | Actual teammate submissions; do not fabricate |
| 9 | S4-TST-06 | #75 | Tester · Laurence | Final test sign-off | Tester evidence and disposition of defects |
| 10 | S4-SM-05 | #74 | Scrum Master · Zuriel | Final review, retrospective and project report | Actual PR merges, QA evidence and release state |

## Status on 2026-12-08

| Role | Sprint 4 tasks | State |
|---|---|---|
| Developer · Gabriel | S4-DEV-01…08 | Complete on `s4/dev-01` … `s4/dev-08`. Stacked on `s3/dev-08`: `s4/dev-01` → `s4/dev-02` → `s4/dev-03` → `s4/dev-06` / `s4/dev-07`; `s4/dev-01` → `s4/dev-04` → `s4/dev-05`; `s4/dev-08`. Not merged. |
| DB Admin · Marco | S4-DBA-01…06 | Complete on `s4/dba-01` … `s4/dba-06`. Not merged. |
| UI/UX · Elish | S4-UIX-01…05 | UIX-01…04 on their branches; UIX-05 (final pass on the built screens) handled separately. Not merged. |
| Scrum Master · Zuriel | S4-SM-01…05 | Documents on `s4/sm-01` … `s4/sm-05`. S4-SM-04 peer evaluations not collected yet. Not merged. |
| Tester · Laurence | S4-TST-01…06 | Not started; no branches. |

- PRs opened earlier for these branches were closed unmerged and archived because they were opened too early. Each member now opens new PRs for their own branches, reviewed by a teammate. DB migrations merge first (`s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then Sprint 3 and Sprint 4 DBA), then the Sprint 1–2 follow-ups, then the Developer stack in the order above. UI/UX and Scrum Master documents can merge at any time.
- Local rebuild of all Sprint 1–4 work on 2026-12-08 (Supabase CLI 3.0.0 on Docker): 43 migrations and the seed applied cleanly; unit tests 517/517, TypeScript check and production build pass; 34/34 SQL tests, 5/5 concurrency scripts and the backup/restore script pass.
- Fixes made after review against the Student Guide: sales list, New Sale and Sale Details match the guide; reports follow §3.7 and Top reports skip sales with no amount (S4-DBA-03); demo deleted sale TR000125 (S4-DBA-05 seed); the NB0005 price gap on TR000075–TR000124 is fixed (S4-DBA-01); stamps use the guide format and name the signed-in user (S1-DBA-06, S4-DEV-08); the settings page is Superadmin-only.
- Final local follow-up: Sales and Reports rendered at phone widths, and all seven reports responded for Superadmin. Full release sign-off remains pending.

## Risks still open

| Risk | Owner | Next step |
|---|---|---|
| Sprint 3–4 work not merged; long Developer stack. | All role owners; Zuriel coordinates | Merge one PR at a time in the agreed order, each reviewed by a teammate. |
| No Sprint 4 Tester results. | Laurence | S4-TST-01…06 not started; final sign-off depends on them. |
| Hosted Supabase has only the Sprint 2 migrations; Free plan has no managed backups. | Marco | Back up, then apply the remaining migrations with `scripts/db-push.sh` after the PRs merge. |
| Payments have no right of their own in the 36-right catalogue. | Gabriel | Payments stay Admin/Superadmin only, as planned; the screen explains this. |
| Email delivery (first password, reset) and Google sign-in need real accounts and credentials. | Gabriel | Check against a real mailbox; configure a Google OAuth client before enabling Google sign-in. |
| Peer evaluations not collected. | Zuriel | Run S4-SM-04 through the approved private process. |
