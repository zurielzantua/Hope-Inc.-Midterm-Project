# S4-DBA-06 Final Database Review: Rebuild, Backup and Restore

- **Task:** S4-DBA-06 — final database rebuild, backup and documentation
- **Owner:** DB Admin · Marco
- **Final review date:** 2026-12-08
- **Scope:** every migration from Sprints 1–4 (43 files), `supabase/seed.sql`, the SQL regression tests, the concurrency scripts and `scripts/backup-restore-test.sh`.

## Summary of the final rebuild (2026-12-08)

The database was rebuilt from scratch on a local Supabase stack (Supabase CLI 3.0.0, the version pinned in `package-lock.json`, running on Docker) from the combined Sprint 1–4 task branches. No hosted database was touched.

| Check | Result |
|---|---|
| `supabase db reset`: 43 migrations + `supabase/seed.sql` | Applied cleanly |
| SQL regression tests (listed below) | **35/35 pass** |
| `hope_user_permission_management.sql` and `s2_dba_03_validation_constraints.sql`, each in its own empty isolated database | Pass (included above) |
| Concurrency scripts (`supabase/tests/*.sh`) | **5/5 pass** |
| `scripts/backup-restore-test.sh` (custom-format dump, restore into a new database, core-table row counts compared) | **Pass** |
| Node unit tests (`node --test tests/*.test.mjs`) | 517/517 pass |
| TypeScript check (`tsc --noEmit`) | Pass |
| Production build (`next build`) | Pass |
| Final browser follow-up | Authenticated dashboard, User Management, Product search, HR, Sales and Reports screens rechecked locally. Full-course sign-off remains with the team. |

The 35 SQL tests and 5 concurrency scripts are:

- SQL: `hope_audit_user`, `hope_first_password_claim`, `hope_first_password_rls`, `hope_last_superadmin_guard`, `hope_last_superadmin_guard_concurrency`, `hope_product_price_as_of`, `hope_superadmin_actor_attribution`, `hope_user_permission_management`, `s1_dba_03_user_module_access`, `s1_dba_06_audit_actor_header`, `s1_dba_06_guide_stamp_format`, `s1_dev_07_module_access_rpcs`, `s1_dev_07_rights_user_targets_only`, `s2_dba_01_customer_product_active_views`, `s2_dba_03_validation_constraints`, `s2_dba_04_child_record_delete_rules`, `s2_dba_05_seed_fixtures`, `s2_dba_06_product_prices_as_of`, `s3_dba_01_employee_current_job`, `s3_dba_02_employee_sepdate`, `s3_dba_02_job_history_unique_date`, `s3_dba_03_app_user_employee_link`, `s3_dba_04_hr_parent_rules`, `s3_dba_05_hr_demo_seed`, `s3_dba_06_hr_indexes`, `s3_dev08_hr_salary_access`, `s4_dba_01_historical_sale_prices`, `s4_dba_01_sales_totals`, `s4_dba_02_payment_balances`, `s4_dba_03_report_queries`, `s4_dba_04_audit_log_view`, `s4_dba_05_deleted_sale_demo_seed`, `s4_dba_05_sales_child_lifecycle`, `s4_dev_01_sales_header_edit`, `s4_dev01_transaction_number`.
- Concurrency: `hope_last_superadmin_guard_concurrency.sh`, `s2_dba_04_child_parent_concurrency.sh`, `s3_dba_04_hr_parent_concurrency.sh`, `s4_dba_05_migration_lock_gate.sh`, `s4_dba_05_sales_concurrency.sh`.

Each SQL test creates its own fixtures and rolls them back. The concurrency scripts run against a `*_test` copy of the database with `HOPE_NON_PRODUCTION=YES`.

## Recorded Sale prices

Product prices change over time, but a Sale keeps the price it was sold at (Student Guide §2.5).

- Prices live in PRICEHIST with an effective date; the current price is the latest active row on or before today.
- When a Sale Detail line is added, the `salesdetail_biu_snapshot_unitprice` trigger (S4-DBA-01) copies the price in force on the Sale's date into `salesdetail.unitprice` (`numeric(10,2)`). A new Sale defaults to today, so it records the current price. Any price sent by a client is ignored.
- Line totals and Sale totals (`v_saleline`, `sales_totals`) use the recorded price, never the current price.
- Changing or adding a price never touches recorded lines; changing a recorded price is refused (`sale_detail_unitprice_immutable`). The only re-pricing is an explicit Sale date change (`update_sale_and_reprice`) or restoring a deleted line; both use the price in force on the Sale's date, not today's.
- The Supabase API roles (`authenticated`, `anon`) have no row-level-security policy on PRICEHIST, SALES or SALESDETAIL, so they cannot read or write them directly; all writes go through the server after a rights check.
- `s4_dba_01_historical_sale_prices.sql` tests the 100 → 200 → 300 scenario, client price manipulation and direct API writes.

## Integration status

All Sprint 1–4 task branches are on GitHub. Sprint 1–2 work is merged into `setup/initial-project-structure`; the Sprint 3–4 work and the Sprint 1–2 follow-ups are not merged yet. Each team member opens the PRs for their own role's branches and a teammate reviews them. Database migrations go first, in this order: `s2/dba-04`, `s1/dba-03`, `s1/dba-06`, then the Sprint 3 and Sprint 4 DBA branches. This review must be re-run on `setup/initial-project-structure` once all migrations are merged there.

## Final migration inventory (43 migrations)

A fresh rebuild applies these files in timestamp order. "Merged" means the file is already in `setup/initial-project-structure`.

| # | Version | Migration | Task / branch |
|---:|---|---|---|
| 1 | `20261019000001` | hope_base_tables | S1-DBA-02 (merged) |
| 2 | `20261019000002` | hope_audit_soft_delete | S1-DBA-02 (merged) |
| 3 | `20261019000003` | hope_enable_rls | S1-DBA-02 (merged) |
| 4 | `20261102000001` | hope_accounts_permissions | S1-DBA-03 (merged) |
| 5 | `20261102000002` | hope_rls_hardening | S1 (merged) |
| 6 | `20261102000003` | hope_password_reset_tokens | S1-DBA-04 (merged) |
| 7 | `20261103000001` | hope_seed_catalogues | S1-DBA-05 (merged) |
| 8 | `20261104000001` | hope_first_password_rls | S1 (merged) |
| 9 | `20261104000002` | hope_authenticated_audit_user | S1-DBA-06 (merged) |
| 10 | `20261104231000` | hope_first_password_claim | S1 (merged) |
| 11 | `20261104232710` | hope_first_password_json_boolean_marker | S1 (merged) |
| 12 | `20261104233314` | hope_audit_stamp_auth_uuid | S1-DBA-06 (merged) |
| 13 | `20261105013946` | hope_last_superadmin_guard | S1 (merged) |
| 14 | `20261105022225` | hope_superadmin_actor_attribution | S1-DEV-06 (merged) |
| 15 | `20261105033601` | dev06_require_completed_superadmin_actor | S1-DEV-06 (merged) |
| 16 | `20261105040425` | dev07_user_permission_management | S1-DEV-07 (merged) |
| 17 | `20261113000001` | hope_first_password_onboarding_fix | S1 (merged) |
| 18 | `20261121075047` | s2_dba_01_customer_product_active_indexes | S2-DBA-01 (merged) |
| 19 | `20261122053109` | s2_dba_02_product_price_as_of | S2-DBA-02 (merged) |
| 20 | `20261122074126` | s2_dba_03_required_payterm_unit | S2-DBA-03 (merged) |
| 21 | `20261122081413` | s2_dba_04_active_child_parent_lock | S2-DBA-04 (merged; `BEGIN;`/`COMMIT;` wrap on `s2/dba-04`) |
| 22 | `20261122134849` | s2_dba_06_batch_product_prices_as_of | S2-DBA-06 (merged) |
| 23 | `20261125105453` | s3_dba_01_employee_current_job | S3-DBA-01 / `s3/dba-01` |
| 24 | `20261125131921` | s3_dba_02_unique_employee_effective_date | S3-DBA-02 / `s3/dba-02` |
| 25 | `20261125132614` | s3_dba_03_app_user_employee_link | S3-DBA-03 / `s3/dba-03` |
| 26 | `20261125132913` | s3_dba_04_hr_parent_locks | S3-DBA-04 / `s3/dba-04` |
| 27 | `20261125153010` | s4_dba_01_sales_line_totals | S4-DBA-01 / `s4/dba-01` |
| 28 | `20261125154500` | s4_dev_01_sales_transaction_number | S4-DEV-01 / `s4/dev-01` |
| 29 | `20261129165339` | s3_dba_06_hr_active_child_indexes | S3-DBA-06 / `s3/dba-06` |
| 30 | `20261129233000` | s4_dba_02_payment_balance_views | S4-DBA-02 / `s4/dba-02` |
| 31 | `20261129234500` | s4_dba_03_report_queries | S4-DBA-03 / `s4/dba-03` |
| 32 | `20261129235000` | s4_dba_04_audit_log_superadmin_view | S4-DBA-04 / `s4/dba-04` |
| 33 | `20261129235500` | s4_dba_05_active_sales_children_lock | S4-DBA-05 / `s4/dba-05` |
| 34 | `20261206140000` | s4_dev_01_sales_header_edit | S4-DEV-01 / `s4/dev-01` |
| 35 | `20261207090000` | s1_dba_06_audit_actor_header | S1-DBA-06 / `s1/dba-06` |
| 36 | `20261207100000` | s4_dba_01_restore_nb0005_price | S4-DBA-01 / `s4/dba-01` |
| 37 | `20261207110000` | s3_dba_02_employee_sepdate_after_hiredate | S3-DBA-02 / `s3/dba-02` |
| 38 | `20261208090000` | s4_dev_01_header_edit_skips_deleted_lines | S4-DEV-01 / `s4/dev-01` |
| 39 | `20261208110000` | s1_dba_06_guide_stamp_format | S1-DBA-06 / `s1/dba-06` |
| 40 | `20261208120000` | s1_dba_03_user_module_access | S1-DBA-03 / `s1/dba-03` |
| 41 | `20261208120100` | s1_dev_07_module_access_rpcs | S1-DEV-07 / `s1/dev-07` |
| 42 | `20261208130000` | s4_dba_03_top_reports_skip_empty_sales | S4-DBA-03 / `s4/dba-03` |
| 43 | `20261208140000` | s1_dev_07_rights_user_targets_only | S1-DEV-07 / `s1/dev-07` |

Migrations #28, #34, #38, #41 and #43 are application-side database changes that live on Developer task branches, so each ships with the code that uses it. Any migration added later must be appended here.

### What the later migrations (#34–#43) change

- **#34 / #38 S4-DEV-01 Sale header edit:** `update_sale_and_reprice()` edits an active Sale header and, when the sale date changes, re-snapshots the prices of active lines. #38 leaves soft-deleted lines alone (their snapshot and DELETE stamp are kept) and re-snapshots a line's price when it is restored.
- **#35 S1-DBA-06 audit actor:** `audit_user()` records the verified user's email for service-role writes that carry the server-set `x-hope-actor` header. The header is ignored for every other role. Contract: `docs/s1-dba-06-audit-actor-contract.md`.
- **#36 S4-DBA-01 NB0005 price:** restores the HopeDB price row `2011-02-01 NB0005 1184.72`, which the base migration had dropped, and fills the 26 empty NB0005 price snapshots on TR000075–TR000124. No active line is left without a price. Storing the unit-price snapshot is a deliberate exception to the guide's "derived data is not stored" rule (§2.2): it keeps past Sales stable when Price History is corrected.
- **#37 S3-DBA-02 separation date:** adds `CHECK (sepdate IS NULL OR sepdate >= hiredate)`, added as NOT VALID and validated after a pre-check. The seed includes employee Q9006, who is both separated and deleted.
- **#39 S1-DBA-06 stamp format:** every stamp now uses the guide §2.3 format `CREATED/EDITED/DELETED/RESTORED <actor> YYYY-MM-DD H:MI AM` (Asia/Manila). Existing stamps written in the two older formats were converted once.
- **#40 S1-DBA-03 module access:** new `user_module_access` table. A User can have a module switched on with no action rights (read-only), as in guide §3.8. The right catalogue stays at exactly 36 rights.
- **#41 S1-DEV-07 Rights dialog RPCs:** `get_user_module_access()` and `set_user_access()` read and save module boxes and rights together, as the signed-in Admin, so stamps and the audit log name that Admin.
- **#42 S4-DBA-03 Top reports:** Top Customers, Top Products and Top Sales skip Sales whose total is 0.00 (all lines deleted). The three reports still add up to the same total.
- **#43 S1-DEV-07 rights for Users only:** the rights RPCs refuse Admin and Superadmin targets for every caller (guide §3.8: Rights is a User action).

The seed (`supabase/seed.sql`, S2-DBA-05, S3-DBA-05, S4-DBA-05) is synthetic. It includes deleted Sale TR000125 (lines and payment deleted first, total shown as 0.00), separated-and-deleted employee Q9006 and the D5\*/Q9\* demo customers, products, departments, jobs and employees.

## Supabase CLI v3: explicit transactions for `LOCK TABLE`

Supabase CLI v3 no longer wraps each migration file in a transaction. A migration with a top-level `LOCK TABLE` therefore stops `supabase db reset` with `LOCK TABLE can only be used in transaction blocks (SQLSTATE 25P01)`.

**Rule:** a migration with a top-level `LOCK TABLE` (or any other statement that is only valid inside a transaction block, such as a top-level `SET LOCAL`) must start with `BEGIN;` and end with `COMMIT;`. `LOCK TABLE` inside a function body does not need this, because it runs inside the calling transaction.

**Decision on the already-pushed migrations.** Four DBA tasks had already pushed migrations with a top-level `LOCK TABLE`. Each received the `BEGIN;`/`COMMIT;` wrap as a follow-up commit on its own task branch:

| Task | Migration(s) | Hosted status |
|---|---|---|
| S2-DBA-04 | `20261122081413_s2_dba_04_active_child_parent_lock.sql` | Merged and already applied to the hosted project |
| S3-DBA-04 | `20261125132913_s3_dba_04_hr_parent_locks.sql` | Not applied to the hosted project |
| S4-DBA-01 | `20261125153010_s4_dba_01_sales_line_totals.sql`, `20261207100000_s4_dba_01_restore_nb0005_price.sql` | Not applied to the hosted project |
| S4-DBA-05 | `20261129235500_s4_dba_05_active_sales_children_lock.sql` | Not applied to the hosted project |

Why this is acceptable even though migrations are otherwise forward-only:

- The wrap does not change behaviour. Under the older CLI each file already ran as one transaction; the explicit `BEGIN;`/`COMMIT;` gives the same single transaction under CLI v3.
- Hosted migration history is keyed by version. `20261122081413` is already recorded on the hosted project, so `supabase db push` will not run it again. The other files have not been applied to the hosted project yet and will run once, wrapped.
- A new "fix" migration could not help: the rebuild fails on the original file before any later migration runs.

Every other change in this review is a new, later-timestamped migration.

## Local stack and hosted project: what needs Docker

- **Hosted Supabase (the team's shared project):** no Docker. The Supabase CLI connects over the network. `scripts/db-push.sh` runs `supabase db push --dry-run`, shows the pending migrations and asks for confirmation before pushing. Apply hosted migrations only with the team's agreement and after taking a backup (below).
- **Local stack (optional):** `npx supabase start` and `npx supabase db reset` run Postgres, Auth and the API in Docker containers. This is only needed to rebuild and test the database locally, as in this review.

## Backup and restore

The hosted project is on the Supabase Free plan, which has no managed backups. Take an operator-managed export before any hosted migration. See [Database Backups](https://supabase.com/docs/guides/platform/backups) and [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). PostgreSQL dumps do not include Supabase Storage objects.

`scripts/backup-restore-test.sh` checks the procedure on a non-production database. It makes a custom-format `pg_dump`, restores it into a new database with `pg_restore --exit-on-error --no-owner`, compares the core table row counts and exits with an error on any mismatch. It refuses to run unless all of these are set:

```sh
HOPE_BACKUP_NON_PRODUCTION=YES \
HOPE_BACKUP_SOURCE_DB=<name ending in _test> \
HOPE_RESTORE_DB=hope_restore_test_<suffix> \
  scripts/backup-restore-test.sh
```

Connection settings come from `PGHOST`, `PGPORT`, `PGUSER` and `PGPASSFILE`. Never put passwords or service-role keys in command arguments or in this document. The manual equivalent:

```sh
pg_dump --format=custom --no-owner --file=/secure/path/hope-erp.dump --dbname="$HOPE_TEST_DATABASE"
createdb --maintenance-db=postgres --template=template0 "$HOPE_RESTORE_DATABASE"
pg_restore --exit-on-error --no-owner --dbname="$HOPE_RESTORE_DATABASE" /secure/path/hope-erp.dump
```

## How to repeat this review

```sh
npx supabase start
npx supabase db reset
for f in supabase/tests/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break; done
```

- Run `hope_last_superadmin_guard.sql`, `hope_last_superadmin_guard_concurrency.sql`, `hope_superadmin_actor_attribution.sql`, `hope_user_permission_management.sql` and `s2_dba_03_validation_constraints.sql` each in its own empty database (`HOPE_ISOLATED_DATABASE_URL`); their headers explain the setup. The other SQL tests run against the rebuilt, seeded database.
- Run `hope_last_superadmin_guard_concurrency.sh` against an empty database (`HOPE_ISOLATED_DATABASE_URL`, see its header).
- Run each DBA concurrency script (`s2_dba_04_*`, `s3_dba_04_*`, `s4_dba_05_*` `.sh`) against a `*_test` copy of the database with `HOPE_NON_PRODUCTION=YES`.
- Run the backup script as shown above.
- `DATABASE_URL` is the local connection string from `npx supabase status`. Never point these tests at the hosted database.

## Hosted project snapshot (read-only, 2026-11-29 and 2026-11-30)

A read-only look at the hosted project (Hope Inc. organization, `main` branch labelled PRODUCTION, Free plan) showed 22 migrations, ending at `20261122134849 s2_dba_06_batch_product_prices_as_of`. No Sprint 3 or Sprint 4 migration had been applied, and the Backups page confirmed the Free plan has no project backups. No hosted migration, restore, data edit or settings change was made then or since. Before pushing the Sprint 3–4 migrations, confirm that the deployed app points at this project and take a backup.

## Earlier evidence (history)

- **2026-11-30, PostgreSQL 17.11 replay of 33 migrations** (local Auth compatibility functions, not a Supabase stack): all S2–S4 DBA SQL tests and the four concurrency checks passed on the source database and again on a restored copy. Backup archive 169,421 bytes, SHA-256 `dc0f557be5ac865c9a287adf1c353e70828294a48b6d80201d5c56a81bffac7c`; source and restored counts matched. At that point legacy NB0005 lines still had no price; migration #36 later fixed this.
- **Earlier on 2026-12-08, local Supabase rebuild of 37 migrations:** found the CLI v3 `LOCK TABLE` problem above. After the wrap, all 37 migrations and the seed applied. `s4_dba_02_payment_balances` failed because it expected TR000075 to be unpriced; the test was rewritten on `s4/dba-02` to build its own unpriced Sale. At that run `hope_user_permission_management` failed with `permission denied for table app_user` and `s2_dba_03_validation_constraints` was not run. Both pass in the final rebuild above.
