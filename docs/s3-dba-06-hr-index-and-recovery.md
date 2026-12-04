# S3-DBA-06 — HR index review and backup/restore evidence

Issue: [#109 — Indexes and backup/restore script](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/109)
Owner: DB Admin · Marco
State: **Published for review; hosted apply pending owner review**
Test date: 2026-11-30 (Asia/Manila)

## Index review

The current-position query in `employee_current_job` filters `JOBHISTORY` by `empno`, excludes soft-deleted rows, applies an effective-date bound, and chooses the latest date. The existing unique index `jobhistory_empno_effdate_key (empno, effdate)` supports per-employee lookup; no separate `empno`-only index is justified. On a full 5,000-Employee list, however, that index visited four inactive history rows per Employee before filtering them. A measured partial effective-date index reduced work on that path.

The S1 `trg_check_children()` parent-deactivation guard counts active `JOBHISTORY` rows by `deptcode` or `jobcode`. Existing indexes lead with `empno`, so they cannot efficiently seek those child rows. S3-DBA-06 adds partial indexes for the exact active-row predicates and the current-position lookup:

- `jobhistory_active_deptcode_idx (deptcode) WHERE NOT is_deleted`
- `jobhistory_active_jobcode_idx (jobcode) WHERE NOT is_deleted`
- `jobhistory_active_empno_effdate_idx (empno, effdate DESC) WHERE NOT is_deleted`

### Measurement

Measured on a disposable local PostgreSQL 17.11 clone with 5,000 synthetic Employees and 25,000 synthetic Job History rows (5 per Employee, one active and four soft-deleted), distributed across 100 Jobs and Departments. The benchmark rolls back fixture rows and temporary candidate indexes; `ANALYZE` statistics may persist, so run it only on a disposable database.

| Query used by | Before candidate indexes | With partial index | Shared buffers |
|---|---:|---:|---:|
| Department active-child count | 2.368 ms, sequential scan | 0.123 ms, bitmap index/heap scan | 285 → 52 |
| Job active-child count | 2.357 ms, sequential scan | 0.112 ms, bitmap index/heap scan | 285 → 52 |
| Full current-position view, 5,000 Employees | 47.834 ms | 14.930 ms | 35,165 → 15,165 |

These are local synthetic measurements, not hosted production performance claims. The reproducible query-plan fixture is `supabase/benchmarks/s3_dba_06_hr_query_plans.sql`; it rolls back its synthetic rows and temporary indexes.

## Migration and regression

The migration was generated with Supabase CLI 3.4.0 using `supabase migration new s3_dba_06_hr_active_child_indexes`:

`supabase/migrations/20261129165339_s3_dba_06_hr_active_child_indexes.sql`

Its timestamp places the additive indexes after the existing HR parent/uniqueness contracts, after S4-DBA-01/S4-DEV-01, and before S4-DBA-02–05. The final S4 migration replay manifest must include it in that order. It changes no rows and does not modify prior migrations.

`supabase/tests/s3_dba_06_hr_indexes.sql` verifies all three partial indexes and confirms that the employee/effective-date uniqueness contract remains present. The migration was applied transactionally to a disposable clone after S3-DBA-01–04; the test passed. The S3-DBA-05 seed assertions also passed on this clone. No hosted migration was applied.

## Backup and restore procedure

`scripts/backup-restore-test.sh` uses PostgreSQL's custom-format `pg_dump`/`pg_restore` tools, including `pg_restore --exit-on-error`. It refuses a source database not named with the `_test` suffix, requires `HOPE_BACKUP_NON_PRODUCTION=YES`, refuses to overwrite an existing restore database, creates the archive in a private mode-0700 directory, and compares core table row counts after restore. The archive is mode 0600. The script leaves the restored database and archive available for inspection; it does not drop or overwrite either.

Example for an approved disposable local database:

```sh
PGHOST=127.0.0.1 PGPORT=55432 PGUSER=postgres \
HOPE_BACKUP_NON_PRODUCTION=YES \
HOPE_BACKUP_SOURCE_DB=hope_erp_s3_replay_test \
HOPE_RESTORE_DB=hope_restore_test_s3dba06_review \
scripts/backup-restore-test.sh
```

Use `.pgpass` or `PGPASSFILE` for password authentication. Do not put passwords, service-role keys, or connection URLs containing secrets in command arguments or this document. After inspection, remove only the specific disposable restore database and private archive created for that run.

### Restore test evidence

On a disposable clone of the S3 replay database, the procedure restored the post-seed database into a new `hope_restore_test_*` database. Source and restored row counts matched:

| Table | Rows |
|---|---:|
| Employee | 40 |
| Department | 14 |
| Job | 21 |
| JobHistory | 63 |
| Customer | 85 |
| Product | 62 |
| Price History | 85 |
| Sales | 124 |
| SalesDetail | 313 |
| Payment | 165 |
| Audit Log | 100 |

The custom-format archive was 152,480 bytes, mode `0600`, SHA-256 `0d0314e8f2bf10960e422bbb460e442b1076aef664362d78816b60f6322c00f7`. S3-DBA-05 fixture assertions and S3-DBA-06 index assertions passed against the restored database. After adding explicit `--exit-on-error`, the final script was also rerun against the base S3 replay database and its core table counts matched. Temporary source/restore databases and private archives were removed after each verification.

### S3-to-S4 upgrade and restore follow-up

A second disposable clone applied S4-DBA-01, S4-DEV-01, this S3-DBA-06 migration, then S4-DBA-02–05 in timestamp order. S3-DBA-05 seed data was loaded after migrations. S2-DBA-05, S3-DBA-01–06, S4-DBA-01–05 and S4-DEV-01 SQL checks passed; the S3-DBA-04 parent concurrency test passed. The upgraded clone was backed up and restored; core table counts matched and S3-DBA-05/06 plus S4-DBA-02/04/05 checks passed again after restore. Archive SHA-256: `520a694d6ecc3f9c1def9b47dc44bb13535232800b2bb7c82f5d92c64e1213f0`. The temporary databases and archive were removed.

## Verification boundary

- Index rationale and query plans were measured locally on synthetic data.
- The backup/restore script and migration are prepared for a disposable local PostgreSQL test; they do not prove hosted Supabase Auth, PostgREST, RLS, or production backup coverage.
- The complete `supabase/seed.sql` loaded into a disposable schema-only clone of the S3 database with ACLs preserved and no rows. The S2-DBA-05 seed test and S3-DBA-01/05/06 assertions passed. This verifies seed behavior against an empty-data S3 schema snapshot; a full `supabase db reset` migration replay was not run in this session.
- Do not apply this migration to hosted Supabase without the DB Admin's review and the approved recovery point.
