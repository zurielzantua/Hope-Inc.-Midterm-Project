# S4-DBA-04 Audit Query Contract

`public.audit_log_superadmin` exposes only `audit_id`, `table_name`, `action`, `record_key`, `action_by`, and `action_at`. It intentionally omits `old_values` and `new_values`, which can contain sensitive record data.

The Superadmin viewer filters by exact actor, action, table, record key, and an inclusive Manila date range; it sorts newest action/time first with `audit_id` as the tie-breaker and reads 50 rows per page. The application authenticates the current session as Superadmin before querying with its server-only `service_role` key. The view grants SELECT only to `service_role`; the base table's SELECT grant is revoked from `PUBLIC`, `anon`, and `authenticated` while append-only audit triggers remain unchanged.
