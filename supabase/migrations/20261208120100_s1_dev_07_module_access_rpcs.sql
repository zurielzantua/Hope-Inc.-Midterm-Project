-- S1-DEV-07 follow-up: Rights dialog reads and saves module access together
-- with action rights (Student Guide §3.8). Requires the S1-DBA-03 table
-- public.user_module_access (20261208120000_s1_dba_03_user_module_access.sql).
--
--   get_user_module_access(target)            -> the 5 business modules and
--                                                whether each is switched on
--   set_user_access(target, modules, rights)  -> atomically saves the ticked
--                                                module boxes and rights
--
-- Same authorization as get/set_user_permissions: the verified caller must be
-- an approved, unblocked Admin/Superadmin who finished first-password setup;
-- Admins may manage Users only. Every right must belong to a module that is
-- switched on in the same request. Writes run as the caller's JWT, so stamps
-- and audit_log rows name the Admin who saved the dialog.

CREATE OR REPLACE FUNCTION public.get_user_module_access(p_target_user_id UUID)
RETURNS TABLE (
    module_id BIGINT,
    module_code TEXT,
    module_name TEXT,
    is_enabled BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.can_manage_user_permissions(p_target_user_id) THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'rights_access_denied';
    END IF;

    RETURN QUERY
    SELECT m.module_id,
           m.module_code::TEXT,
           m.module_name::TEXT,
           uma.auth_user_id IS NOT NULL
      FROM public.module AS m
      LEFT JOIN public.user_module_access AS uma
        ON uma.auth_user_id = p_target_user_id
       AND uma.module_id = m.module_id
       AND NOT uma.is_deleted
     WHERE NOT m.is_deleted
       AND m.module_code IN ('customer', 'product', 'human_resources', 'sales', 'reports')
     ORDER BY m.module_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_user_access(
    p_target_user_id UUID,
    p_module_ids BIGINT[],
    p_right_ids BIGINT[]
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_count INTEGER;
    v_distinct_count INTEGER;
BEGIN
    IF p_module_ids IS NULL OR COALESCE(pg_catalog.array_ndims(p_module_ids), 1) > 1
       OR pg_catalog.cardinality(p_module_ids) > 5
       OR pg_catalog.array_position(p_module_ids, NULL::BIGINT) IS NOT NULL THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_module_ids';
    END IF;
    SELECT pg_catalog.count(*)::INTEGER, pg_catalog.count(DISTINCT requested.module_id)::INTEGER
      INTO v_count, v_distinct_count
      FROM pg_catalog.unnest(p_module_ids) AS requested(module_id);
    IF v_count <> v_distinct_count THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_module_ids';
    END IF;

    PERFORM target.auth_user_id
      FROM public.app_user AS target
     WHERE target.auth_user_id = p_target_user_id
       AND NOT target.is_deleted
     FOR UPDATE;

    IF NOT public.can_manage_user_permissions(p_target_user_id) THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'rights_access_denied';
    END IF;

    IF EXISTS (
        SELECT 1
          FROM pg_catalog.unnest(p_module_ids) AS requested(module_id)
          LEFT JOIN public.module AS m ON m.module_id = requested.module_id
         WHERE m.module_id IS NULL OR m.is_deleted
            OR m.module_code NOT IN ('customer', 'product', 'human_resources', 'sales', 'reports')
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_module_ids';
    END IF;

    -- Every right must sit under a module box that is ticked.
    IF p_right_ids IS NOT NULL AND EXISTS (
        SELECT 1
          FROM pg_catalog.unnest(p_right_ids) AS requested(right_id)
          LEFT JOIN public.right_catalog AS r ON r.right_id = requested.right_id
         WHERE r.right_id IS NULL
            OR NOT (r.module_id = ANY (p_module_ids))
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'invalid_right_ids';
    END IF;

    -- Rights first (validates the rights array; active rights switch their
    -- module on through the S1-DBA-03 trigger).
    PERFORM public.set_user_permissions(p_target_user_id, p_right_ids);

    -- Then switch off modules that are no longer ticked (no rights remain in
    -- them) and switch on the ticked ones.
    UPDATE public.user_module_access AS existing
       SET is_deleted = TRUE
     WHERE existing.auth_user_id = p_target_user_id
       AND NOT existing.is_deleted
       AND NOT (existing.module_id = ANY (p_module_ids));

    INSERT INTO public.user_module_access AS existing (auth_user_id, module_id)
    SELECT p_target_user_id, requested.module_id
      FROM pg_catalog.unnest(p_module_ids) AS requested(module_id)
    ON CONFLICT (auth_user_id, module_id)
    DO UPDATE SET is_deleted = FALSE
     WHERE existing.is_deleted;

    RETURN TRUE;
END;
$$;

ALTER FUNCTION public.get_user_module_access(UUID) OWNER TO postgres;
ALTER FUNCTION public.set_user_access(UUID, BIGINT[], BIGINT[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_user_module_access(UUID) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.set_user_access(UUID, BIGINT[], BIGINT[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_module_access(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_access(UUID, BIGINT[], BIGINT[]) TO authenticated;

COMMENT ON FUNCTION public.get_user_module_access(UUID) IS
'S1-DEV-07: the five business modules and whether each is switched on for the target user; same manager checks as get_user_permissions.';
COMMENT ON FUNCTION public.set_user_access(UUID, BIGINT[], BIGINT[]) IS
'S1-DEV-07: atomically saves the Rights dialog (ticked modules + rights); every right must belong to a ticked module.';
