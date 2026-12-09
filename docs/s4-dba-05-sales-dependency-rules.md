# S4-DBA-05 Sales Dependency Rules

| Operation | Result |
|---|---|
| Soft-delete a Sale with an active Sale Detail or Payment | Rejected with `P0001` and `Cannot delete sales row: N active related record(s) still exist.` |
| Insert or restore a Sale Detail under an inactive Sale | Rejected with `23514` / `active_parent_required` |
| Insert or restore a Payment under an inactive Sale | Rejected with `23514` / `active_parent_required` |
| Create an active Payment without a Sale link | Rejected by `payment_active_transno_required` |
| Restore a Sale whose Customer is inactive | Rejected with `23514` / `active_parent_required` |

Sale Details and Payments remain separate soft-deleted rows when a Sale is deactivated. Restore the Customer first when required, then restore the Sale, then restore each child only if it is still valid. No cascade changes child Status or Stamp.

The child-write trigger locks the Sales row before checking its Status. In a two-session local PostgreSQL 17 test, a Payment insert waited while another transaction held the Sale lock during deactivation; after that commit, the insert failed with `active_parent_required` and no Payment row was created. This closes the check-then-write race for inserts/restores. Deactivating the Sale with existing active children remains blocked by the existing child-count trigger.

The migration attempts locks on `salesdetail`, `payment`, then their `sales` parent before locking other referenced tables, using `NOWAIT`. If any conflicting write transaction is active, it aborts before changing schema/data with PostgreSQL's lock-not-available error; retry after those writes drain. The child-before-parent sequence documents the foreign-key write path. The migration remains transactional and its preflight runs while these locks are held.

`supabase/tests/s4_dba_05_migration_lock_gate.sh` holds an in-flight Detail write, verifies that the same `NOWAIT` lock set fails with `55P03`, then verifies the lock set succeeds after the write commits. It runs only against an isolated database whose name ends in `_test`.

The task branch also contains `supabase/tests/s4_dba_05_sales_concurrency.sh`. It exercises parent-first and child-first races for both Sale Details and Payments. All four races passed against the fresh local migration replay and again after backup/restore on PostgreSQL 17.11. The script requires an isolated disposable database; its fixtures are synthetic.

The script refuses to run unless `HOPE_NON_PRODUCTION=YES` and `PGDATABASE` ends in `_test`.

The migration preflight fails without changing data if active Sale Details or Payments already reference an inactive Sale, or an active Payment has no Sale link. These conditions require data-owner disposition before applying the migration.
