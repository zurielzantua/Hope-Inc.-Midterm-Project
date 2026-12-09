-- S1-DEV-07 follow-up: Rights apply to User accounts only (Student Guide §3.8:
-- "For a User the actions are Block / Unblock, Rights and Edit").
--
-- Admins and the Superadmin already hold every right, so their rights and
-- module access are not managed in the Rights dialog. Until now the shared
-- check let a Superadmin read and change the rights of Admin and Superadmin
-- accounts through the RPCs. This redefines that check so every caller,
-- including the Superadmin, is refused (42501 rights_access_denied) for
-- Admin and Superadmin targets in:
--   get_user_permissions / set_user_permissions
--   get_user_module_access / set_user_access
-- The caller checks (approved, unblocked Admin/Superadmin who finished
-- first-password setup) are unchanged.

CREATE OR REPLACE FUNCTION public.can_manage_user_permissions(p_target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
          FROM public.app_user AS actor
          JOIN public.role AS actor_role ON actor_role.role_id = actor.role_id
          JOIN auth.users AS auth_actor ON auth_actor.id = actor.auth_user_id
          JOIN public.app_user AS target ON target.auth_user_id = p_target_user_id
          JOIN public.role AS target_role ON target_role.role_id = target.role_id
         WHERE actor.auth_user_id = auth.uid()
           AND actor_role.role_code IN ('admin', 'superadmin')
           AND NOT actor_role.is_deleted
           AND actor.account_state = 'approved'
           AND NOT actor.is_blocked
           AND NOT actor.is_deleted
           AND (auth_actor.raw_app_meta_data -> 'hope_first_password_complete') = 'true'::jsonb
           AND (auth.jwt() -> 'app_metadata' -> 'hope_first_password_complete') = 'true'::jsonb
           AND NOT target.is_deleted
           AND NOT target_role.is_deleted
           AND target_role.role_code = 'user'
    );
$$;

ALTER FUNCTION public.can_manage_user_permissions(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.can_manage_user_permissions(UUID) FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.can_manage_user_permissions(UUID) IS
'S1-DEV-07: true when the verified caller is an approved, unblocked Admin/Superadmin who finished first-password setup and the target is an active User account. Admin and Superadmin targets are never managed through Rights.';
