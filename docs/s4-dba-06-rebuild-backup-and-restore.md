# S4-DBA-06 Rebuild, Backup, and Restore Evidence

## Earlier local S4 migration snapshot

This earlier S4-only snapshot is preserved as history. It did not record whether the later S3-DBA-06 index migration was included; use the complete fresh replay below for the current Sprint 3→4 verification.

The disposable PostgreSQL 17.11 test cluster was upgraded from `hope_erp_s3_replay_test`, which already contained the Sprints 1–3 schema plus the local Auth compatibility shims. The S4 migrations were applied transactionally in this order:

1. `20261125153010_s4_dba_01_sales_line_totals.sql`
2. `20261125154500_s4_dev_01_sales_transaction_number.sql`
3. `20261129233000_s4_dba_02_payment_balance_views.sql`
4. `20261129234500_s4_dba_03_report_queries.sql`
5. `20261129235000_s4_dba_04_audit_log_superadmin_view.sql`
6. `20261129235500_s4_dba_05_active_sales_children_lock.sql`

All six files applied without manual schema edits. The S4-DBA-01 through S4-DBA-05 SQL regression files and the S4-DEV-01 transaction-number test completed successfully on this upgraded database. Tests use disposable rows in explicit transactions and roll them back.

## Local backup and restore

A custom-format `pg_dump` archive was created from the local disposable S4 schema clone using PostgreSQL 17.11, then restored into a newly created database with `pg_restore --no-owner`. It contains seeded demo data plus a synthetic S4-DBA-05 race-test fixture; no production data. The archive was 167,010 bytes and stored with mode `0600`. Its SHA-256 was `0a7c53e98495333f54968c197e76468c2cec4729ded65f99598dd31dd5e7f695`.

Source and restored counts matched:

| Table | Rows |
|---|---:|
| Customer | 85 |
| Sales | 124 |
| SalesDetail | 313 |
| Payment | 165 |
| Audit Log | 79 |

The restored database contained the S4 sales total/payment balance views, three report RPCs, the audit summary view, and the active Payment-to-Sale constraint/trigger. The five S4 DBA SQL regression files passed again after restore.

## Hosted Supabase snapshot

Read-only inspection in the signed-in Orca browser on 2026-11-29 found the Hope Inc. organization project `cocomber1234's Project` (`xpfojvcfhudwtritpofx.supabase.co`, region `ap-northeast-2`). Its project overview showed a healthy `main` production branch; the migration history's latest entry was `20261122134849 s2_dba_06_batch_product_prices_as_of`. No S3/S4 migrations were listed. The overview also showed “No backups” and “No repository connected.” No hosted changes were made. The Vercel production environment's Supabase URL was not independently matched to this project.

### Read-only recheck — 2026-11-30

In the Orca browser, the project remained under the `Hope Inc.` organization with `main` labeled **PRODUCTION**. The project was on the **Free** plan. Its migration history contained 22 entries and still ended at `20261122134849 s2_dba_06_batch_product_prices_as_of`; none of the Sprint 3 or Sprint 4 migrations had been applied. The Backups page stated that the Free plan does not include project backups. No hosted migration, restore, data edit, or settings change was performed. The production Vercel Supabase URL remains unmatched to this project.

Supabase documents that Free projects do not receive managed scheduled backups; database exports are a separate operator-managed backup path. See [Database Backups](https://supabase.com/docs/guides/platform/backups) and [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). PostgreSQL dumps do not include Supabase Storage objects.

## Fresh S1→S4 migration replay — 2026-11-30

A new disposable PostgreSQL 17.11 cluster was created on tmpfs. Starting from integration baseline `6f229eb068981691de2440242a7008cd9757ee3c`, all 22 S1/S2 migrations plus the following 11 S3/S4 migrations were applied in timestamp order. Every file applied in its own transaction; no manual schema edits were needed.

| Version | Migration |
|---|---|
| `20261125105453` | S3-DBA-01 employee current job |
| `20261125131921` | S3-DBA-02 unique employee effective date |
| `20261125132614` | S3-DBA-03 app-user employee link |
| `20261125132913` | S3-DBA-04 HR parent locks |
| `20261125153010` | S4-DBA-01 Sales line totals |
| `20261125154500` | S4-DEV-01 Sales transaction number |
| `20261129165339` | S3-DBA-06 HR active-child indexes |
| `20261129233000` | S4-DBA-02 Payment balance views |
| `20261129234500` | S4-DBA-03 report queries |
| `20261129235000` | S4-DBA-04 audit summary view |
| `20261129235500` | S4-DBA-05 Sales child locks |

The S3-DBA-05 deterministic seed was then loaded. The disposable environment used local `auth.uid()` / `auth.jwt()` compatibility functions, an `auth.users` fixture table, and the standard Supabase database roles. It is raw PostgreSQL evidence, not a Supabase Auth, PostgREST, or hosted RLS simulation.

### SQL and concurrency checks

- Passed the S2-DBA-01/04/05/06 checks and price-as-of regression; S2-DBA-03 validation passed separately in the empty disposable database its test file requires.
- Passed the S3-DBA-01–06 SQL checks.
- Passed the S4-DBA-01–05 SQL checks.
- Passed the S2-DBA-04 Customer/Product race checks and the S3-DBA-04 Employee/Department/Job parent-first and child-first race checks.
- Added `supabase/tests/s4_dba_05_sales_concurrency.sh` to the S4-DBA-05 task branch. It passed parent-first and child-first races for both Sale Detail and Payment writes.
- The DB test harness supplies `service_role` table/sequence grants to model the raw Postgres test environment. The S4-DBA-04 test confirmed the audit summary view is still SELECT-only for `service_role`, denied to `anon`/`authenticated`, and excludes audit payload columns.

The fixed-date S4-DBA-03 report test initially overlapped seeded/race-test Sales in the populated database. It now chooses a report interval after the maximum existing Sales date, so its counts are isolated without assuming an empty schema. The updated test passed on both the source and restored databases. The seven report paths are split across existing server-side query adapters and the three Top-report RPCs; see `docs/s4-dba-03-report-query-contract.md` and the 7/7 `tests/s4-dev04-reports.test.mjs` run.

### Fresh backup and restore check

The completed disposable source database was backed up in PostgreSQL custom format and restored to a new test database with `pg_restore --exit-on-error --no-owner`. The archive was 160,565 bytes with SHA-256 `8f2c0b93f881386b46e99ee29792216210b967f54eac54f604b9edf20348c899`. Source and restored counts matched:

| Table | Rows |
|---|---:|
| Employee | 44 |
| Department | 14 |
| Job | 21 |
| JobHistory | 63 |
| Customer | 91 |
| Product | 68 |
| PriceHist | 87 |
| Sales | 128 |
| SalesDetail | 314 |
| Payment | 166 |
| Audit Log | 127 |

These counts include synthetic test and concurrency fixtures and are not a canonical seed count. After restore, S2-DBA-05/06, S3-DBA-05/06, and S4-DBA-01–05 SQL checks passed; the S4-DBA-05 race script passed again. The test cluster, restored database, and archive were removed after verification.

## Final S1→S4 replay after S4 integrity fixes — 2026-11-30

The local-only `test/sprint4-integration` preview was assembled from the Developer preview and the current S3/S4 DBA draft files. A fresh PostgreSQL 17.11 database replayed all 33 S1–S4 migrations in timestamp order, then loaded the S3 synthetic seed. No production or hosted database was used.

- The S2-DBA-03 constraint script passed in its required separate empty database.
- All 17 populated-database SQL regression scripts passed, covering S2–S4 DBA contracts, the S4-DEV-01 transaction-number sequence, and the S2 price-as-of query.
- The S4-DBA-01 migration snapshots each effective price on the Sale Detail. Seeded legacy lines with no eligible historical price remain `NULL`; no price was invented.
- The S4-DBA-02 migration rejects existing NULL/nonpositive Payment amounts before applying `NOT NULL` and the positive-amount constraint. The current seeded dataset passed this preflight.
- All four source concurrency checks passed: S2 Customer/Product, S3 HR parent locks, S4 Sale child lifecycle, and the S4 migration-lock gate. The lock gate returned PostgreSQL `55P03` during a live child write and acquired the same lock set after the writer committed.
- A custom-format archive restored with `pg_restore --exit-on-error --no-owner`; all 17 populated SQL checks and all four concurrency checks passed again on the restored database.

The archive was 169,421 bytes with SHA-256 `dc0f557be5ac865c9a287adf1c353e70828294a48b6d80201d5c56a81bffac7c`. Source and restored table counts matched:

| Table | Rows |
|---|---:|
| Employee | 45 |
| Department | 14 |
| Job | 21 |
| JobHistory | 63 |
| Customer | 91 |
| Product | 68 |
| PriceHist | 92 |
| Sales | 129 |
| SalesDetail | 315 |
| Payment | 166 |
| Audit Log | 422 |

Counts include synthetic regression and concurrency fixtures. The local Auth functions and role grants are compatibility shims; these results do not verify hosted Supabase Auth, PostgREST, or hosted RLS. The task branches remain unpublished drafts pending Marco's review and owner-led publication.

## Final recheck after S4 data-integrity fixes — 2026-11-30

A fresh PostgreSQL 17.11 replay applied all 33 S1–S4 migrations in timestamp order, loaded the synthetic seed, and passed the S2-DBA-03 test in its required separate empty schema. The populated source and restored database each passed the 17 SQL regression scripts covering S2–S4 DBA contracts, S4-DEV-01 transaction allocation, and the S2 price-as-of query.

Four concurrency checks passed on both source and restored databases: S2 Customer/Product parent-child, S3 HR parent locks, S4 Sale Detail/Payment lifecycle, and the S4-DBA-05 migration lock gate. The migration gate failed fast with SQLSTATE `55P03` while a Sale Detail write was active, then succeeded after that write committed.

The custom-format backup was 169,421 bytes with SHA-256 `dc0f557be5ac865c9a287adf1c353e70828294a48b6d80201d5c56a81bffac7c`. The restore helper reported matching counts:

| Table | Rows |
|---|---:|
| Employee | 45 |
| Department | 14 |
| Job | 21 |
| JobHistory | 63 |
| Customer | 91 |
| Product | 68 |
| PriceHist | 92 |
| Sales | 129 |
| SalesDetail | 315 |
| Payment | 166 |
| Audit Log | 422 |

Counts include synthetic regression and concurrency fixtures. The replay used local `auth.uid()` / `auth.jwt()` compatibility shims and local role grants; it is not hosted Supabase Auth, PostgREST, or hosted RLS verification. No hosted migration or production-data change was made.

The S4-DBA-01 price-snapshot migration backfills only lines with an eligible historical price and leaves unknown legacy prices `NULL`. S4-DBA-02 refuses invalid existing Payment amounts before enforcing required positive values. Both migrations passed fresh replay and the source/restore regression suite.

## Repeatable local commands

Use a disposable database, the repository's locked migration order, and a private backup path. Set `PGHOST`, `PGPORT`, `PGUSER`, and (if needed) `PGPASSFILE` in the environment; do not put passwords or service-role keys in command arguments or this document.

```sh
pg_dump --format=custom --no-owner --file=/secure/path/hope-erp.dump --dbname="$HOPE_TEST_DATABASE"
createdb --maintenance-db=postgres --template=template0 "$HOPE_RESTORE_DATABASE"
pg_restore --exit-on-error --no-owner --dbname="$HOPE_RESTORE_DATABASE" /secure/path/hope-erp.dump
```

For a migration upgrade, apply each migration in order and transactionally (for `psql`, use `-1 -v ON_ERROR_STOP=1`). Then run the matching `supabase/tests/s4_*.sql` files against the disposable database.

## Remaining release verification

This is local PostgreSQL evidence with compatibility shims, not a hosted Supabase Auth, PostgREST, or hosted RLS test. No hosted migration was applied. Before production migration, first match the actual Vercel deployment to the Supabase project, then arrange an authorized off-site recovery path because the project is Free and has no managed backups. Review hosted role behavior before any migration. S4-DBA-01 through S4-DBA-05 remain local drafts pending Marco's review and publication; S4-DBA-06 remains an uncommitted evidence draft pending his review.
