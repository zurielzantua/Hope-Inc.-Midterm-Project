-- S4-DBA-04: expose only the summary fields required by the Superadmin viewer.
CREATE VIEW public.audit_log_superadmin
WITH (security_invoker = true)
AS
SELECT audit_id, table_name, action, record_key, action_by, action_at
  FROM public.audit_log;

REVOKE ALL ON TABLE public.audit_log_superadmin FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.audit_log_superadmin TO service_role;

-- The Data API roles must not read the underlying JSON payload columns directly.
REVOKE SELECT ON TABLE public.audit_log FROM PUBLIC, anon, authenticated;

COMMENT ON VIEW public.audit_log_superadmin IS
    'Safe audit summary for the server-side Superadmin viewer. Filter actor/action/table/record/time; never expose old_values or new_values.';
