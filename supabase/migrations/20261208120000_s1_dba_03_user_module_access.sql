-- S1-DBA-03 follow-up: per-user module access, separate from action rights.
--
-- Student Guide §3.8: "Ticking a module's box switches that module on; the
-- boxes under it decide what the person may do there." A User can therefore
-- have a module switched on with no action ticked: they may open and view
-- that module (read-only) but cannot add, edit or delete anything. Until now
-- module access was derived only from user_permission, so this state could
-- not be stored. The right catalogue stays at exactly 36 rights: module access
-- is a separate table, not extra rights.
--
--   user_module_access (auth_user_id, module_id) — one active row = the
--   module box is ticked. Soft delete/stamp/audit like every other table.
--
-- Invariants kept by triggers (any write path, including the existing
-- set_user_permissions RPC and seeds):
--   * an active user_permission row switches its module on
--     (user_permission_aiu_module_access);
--   * switching a module off soft-deletes that user's active rights in the
--     module (user_module_access_au_revoke_rights).
--
-- Backward compatibility: every user keeps access to each module in which
-- they currently hold an active right (backfill below). Admin/Superadmin
-- access does not depend on this table (they manage every module).
--
-- Access: RLS on; signed-in, approved users may read only their own active
-- rows (same rule as user_permission). All writes go through the
-- SECURITY DEFINER rights RPCs or trusted server code.

CREATE TABLE public.user_module_access (
    auth_user_id UUID NOT NULL REFERENCES public.app_user(auth_user_id),
    module_id    BIGINT NOT NULL REFERENCES public.module(module_id),
    is_deleted   BOOLEAN NOT NULL DEFAULT FALSE,
    stamp        VARCHAR(60),
    PRIMARY KEY (auth_user_id, module_id)
);

COMMENT ON TABLE public.user_module_access IS
'S1-DBA-03: a ticked module box in the Rights dialog (guide §3.8). Active row = the user may open and view the module; action rights stay in user_permission.';

CREATE INDEX user_module_access_module_active_idx
    ON public.user_module_access (module_id)
    WHERE NOT is_deleted;

CREATE VIEW public.user_module_access_active WITH (security_invoker = true) AS
    SELECT * FROM public.user_module_access WHERE NOT is_deleted;

CREATE TRIGGER user_module_access_biu_stamp
    BEFORE INSERT OR UPDATE ON public.user_module_access
    FOR EACH ROW EXECUTE FUNCTION public.trg_set_stamp();
CREATE TRIGGER user_module_access_aiu_audit
    AFTER INSERT OR UPDATE ON public.user_module_access
    FOR EACH ROW EXECUTE FUNCTION public.trg_audit_log('auth_user_id', 'module_id');
CREATE TRIGGER user_module_access_bd_block
    BEFORE DELETE ON public.user_module_access
    FOR EACH ROW EXECUTE FUNCTION public.trg_block_hard_delete();
CREATE TRIGGER user_module_access_bt_block
    BEFORE TRUNCATE ON public.user_module_access
    FOR EACH STATEMENT EXECUTE FUNCTION public.trg_block_hard_delete();

ALTER TABLE public.user_module_access ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_module_access FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.user_module_access_active FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_module_access TO authenticated;
GRANT SELECT ON TABLE public.user_module_access_active TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_module_access TO service_role;
GRANT SELECT ON TABLE public.user_module_access_active TO service_role;

CREATE POLICY user_module_access_self_read ON public.user_module_access
    FOR SELECT TO authenticated
    USING (
        auth_user_id = auth.uid()
        AND NOT is_deleted
        AND EXISTS (
            SELECT 1
              FROM public.app_user
             WHERE app_user.auth_user_id = auth.uid()
               AND app_user.account_state = 'approved'
               AND NOT app_user.is_blocked
               AND NOT app_user.is_deleted
        )
    );

-- An active right switches its module on.
CREATE OR REPLACE FUNCTION public.trg_user_permission_module_access()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_module_id BIGINT;
BEGIN
    IF NEW.is_deleted THEN
        RETURN NULL;
    END IF;
    IF TG_OP = 'UPDATE' AND NOT OLD.is_deleted
       AND OLD.auth_user_id = NEW.auth_user_id AND OLD.right_id = NEW.right_id THEN
        RETURN NULL;
    END IF;

    SELECT r.module_id INTO v_module_id
      FROM public.right_catalog AS r
     WHERE r.right_id = NEW.right_id;
    IF v_module_id IS NULL THEN
        RETURN NULL;
    END IF;

    INSERT INTO public.user_module_access AS existing (auth_user_id, module_id)
    VALUES (NEW.auth_user_id, v_module_id)
    ON CONFLICT (auth_user_id, module_id)
    DO UPDATE SET is_deleted = FALSE
     WHERE existing.is_deleted;
    RETURN NULL;
END;
$$;

ALTER FUNCTION public.trg_user_permission_module_access() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.trg_user_permission_module_access() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER user_permission_aiu_module_access
    AFTER INSERT OR UPDATE ON public.user_permission
    FOR EACH ROW EXECUTE FUNCTION public.trg_user_permission_module_access();

-- Switching a module off revokes the user's rights inside it.
CREATE OR REPLACE FUNCTION public.trg_user_module_access_revoke_rights()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.is_deleted AND NOT OLD.is_deleted THEN
        UPDATE public.user_permission AS up
           SET is_deleted = TRUE
          FROM public.right_catalog AS r
         WHERE up.auth_user_id = NEW.auth_user_id
           AND up.right_id = r.right_id
           AND r.module_id = NEW.module_id
           AND NOT up.is_deleted;
    END IF;
    RETURN NULL;
END;
$$;

ALTER FUNCTION public.trg_user_module_access_revoke_rights() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.trg_user_module_access_revoke_rights() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER user_module_access_au_revoke_rights
    AFTER UPDATE ON public.user_module_access
    FOR EACH ROW EXECUTE FUNCTION public.trg_user_module_access_revoke_rights();

-- Backfill: keep access to every module in which a user already holds an
-- active right (stamped/audited as a normal insert by the migration actor).
INSERT INTO public.user_module_access (auth_user_id, module_id)
SELECT DISTINCT up.auth_user_id, r.module_id
  FROM public.user_permission AS up
  JOIN public.right_catalog AS r ON r.right_id = up.right_id
 WHERE NOT up.is_deleted
ON CONFLICT (auth_user_id, module_id) DO NOTHING;

-- Rollback (forward-only projects should apply a new migration instead):
--   DROP TRIGGER user_permission_aiu_module_access ON public.user_permission;
--   DROP VIEW public.user_module_access_active; DROP TABLE public.user_module_access;
--   DROP FUNCTION public.trg_user_permission_module_access();
--   DROP FUNCTION public.trg_user_module_access_revoke_rights();
