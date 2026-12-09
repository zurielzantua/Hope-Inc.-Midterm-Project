-- S1-DBA-06 follow-up: make every stamp follow the Student Guide format (§2.3).
--
-- Guide §2.3 / prototype stamps read:
--     CREATED system 2026-10-01 9:00 AM
--     EDITED user1 2026-10-13 1:01 PM
--     DELETED user2 2026-10-13 1:01 PM
--     RESTORED user1 2026-10-13 1:01 PM      (prototype makeStamp('RESTORED'))
--
-- Before this migration two formats were in use:
--   * 20261019000002 seeded rows:   "ADD system 2026-12-08 01:15 AM"
--   * 20261104233314 (all writes):  "ADD user@hope.test 20261208 01:31"
-- Neither used the guide's action words, and the second used a compact
-- 24-hour timestamp.
--
-- What this migration does
--   1. public.hope_format_stamp(action, actor, at) builds the guide text:
--        <VERB> <actor> YYYY-MM-DD H:MI AM|PM     (Asia/Manila wall clock)
--      VERB maps ADD->CREATED, EDIT->EDITED, DELETE->DELETED,
--      RESTORE->RESTORED (the guide words are accepted too).
--      stamp columns are VARCHAR(60). The longest verb (RESTORED, 8) plus the
--      longest time ("2026-10-13 12:01 PM", 19) plus two spaces leaves 31
--      characters, so the actor is always cut to 31 characters. The stamp
--      therefore always fits; audit_log.action_by keeps the full actor.
--   2. public.audit_stamp(action) now calls hope_format_stamp() with now().
--      trg_set_stamp() keeps passing ADD/EDIT/DELETE/RESTORE, so no trigger
--      changes, and audit_log.action keeps its ADD/EDIT/DELETE/RESTORE CHECK
--      values (that column is a machine code, not the display stamp).
--   3. Existing stamps in every public base table that has a "stamp" column
--      are rewritten deterministically from either old pattern into the new
--      format, keeping the same verb, actor and minute.
--
-- How existing rows are rewritten safely
--   The per-table "*_biu_stamp" trigger (trg_set_stamp) restores OLD.stamp
--   when only the stamp changes, so the rewrite would be a no-op. Only the
--   enabled triggers that execute trg_set_stamp() are disabled with
--   ALTER TABLE ... DISABLE TRIGGER for the single UPDATE on that table, then
--   enabled again, all inside this migration's transaction (other sessions
--   never see them disabled). session_replication_role is not used because the
--   migration role (postgres on Supabase) is not a superuser, and it would also
--   silence foreign-key and guard triggers.
--   No audit_log rows are written: trg_audit_log() already skips updates that
--   change only the stamp. This is a display-format conversion, not a business
--   action, and the old/new values in audit_log remain the historical record.
--
-- Forward-only: earlier migrations are not edited. No explicit BEGIN/COMMIT:
-- there is no top-level LOCK TABLE and the migration runner supplies the
-- transaction.

CREATE OR REPLACE FUNCTION public.hope_format_stamp(
    p_action TEXT,
    p_actor TEXT,
    p_at TIMESTAMP WITHOUT TIME ZONE
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
    SELECT CASE upper(btrim(p_action))
               WHEN 'ADD' THEN 'CREATED'
               WHEN 'CREATED' THEN 'CREATED'
               WHEN 'EDIT' THEN 'EDITED'
               WHEN 'EDITED' THEN 'EDITED'
               WHEN 'DELETE' THEN 'DELETED'
               WHEN 'DELETED' THEN 'DELETED'
               WHEN 'RESTORE' THEN 'RESTORED'
               WHEN 'RESTORED' THEN 'RESTORED'
               ELSE left(upper(btrim(p_action)), 8)
           END
           || ' ' || left(COALESCE(NULLIF(btrim(p_actor), ''), 'system'), 31)
           || ' ' || to_char(p_at, 'YYYY-MM-DD FMHH12:MI AM');
$$;

COMMENT ON FUNCTION public.hope_format_stamp(TEXT, TEXT, TIMESTAMP WITHOUT TIME ZONE) IS
'S1-DBA-06: guide §2.3 stamp text "<CREATED|EDITED|DELETED|RESTORED> <actor max 31> YYYY-MM-DD H:MI AM"; always fits VARCHAR(60).';

CREATE OR REPLACE FUNCTION public.audit_stamp(p_action TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
    SELECT public.hope_format_stamp(
        p_action,
        public.audit_user(),
        (now() AT TIME ZONE 'Asia/Manila')::timestamp
    );
$$;

COMMENT ON FUNCTION public.audit_stamp(TEXT) IS
'S1-DBA-06: builds the guide §2.3 stamp (e.g. "EDITED user1 2026-10-13 1:01 PM", Asia/Manila time) for the current audit_user(); audit_log.action_by stores the full actor.';

-- Converts one stamp written in either legacy format; anything else is
-- returned unchanged so the rewrite is idempotent.
CREATE OR REPLACE FUNCTION public.hope_normalize_legacy_stamp(p_stamp TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    m TEXT[];
    v_hour INT;
BEGIN
    IF p_stamp IS NULL THEN
        RETURN NULL;
    END IF;

    -- "EDIT actor 20261208 13:05"
    m := regexp_match(p_stamp,
        '^(ADD|EDIT|DELETE|RESTORE) (.+) ([0-9]{4})([0-9]{2})([0-9]{2}) ([0-9]{2}):([0-9]{2})$');
    IF m IS NOT NULL THEN
        RETURN public.hope_format_stamp(m[1], m[2],
            make_timestamp(m[3]::int, m[4]::int, m[5]::int, m[6]::int, m[7]::int, 0));
    END IF;

    -- "ADD system 2026-12-08 01:15 AM"
    m := regexp_match(p_stamp,
        '^(ADD|EDIT|DELETE|RESTORE) (.+) ([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{1,2}):([0-9]{2}) (AM|PM)$');
    IF m IS NOT NULL THEN
        v_hour := (m[6]::int % 12) + CASE WHEN m[8] = 'PM' THEN 12 ELSE 0 END;
        RETURN public.hope_format_stamp(m[1], m[2],
            make_timestamp(m[3]::int, m[4]::int, m[5]::int, v_hour, m[7]::int, 0));
    END IF;

    RETURN p_stamp;
END;
$$;

COMMENT ON FUNCTION public.hope_normalize_legacy_stamp(TEXT) IS
'S1-DBA-06: rewrites "ADD x YYYYMMDD HH24:MI" and "ADD x YYYY-MM-DD HH12:MI AM" stamps into the guide §2.3 format; other values are returned unchanged.';

REVOKE ALL ON FUNCTION public.hope_normalize_legacy_stamp(TEXT) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
    r RECORD;
    t RECORD;
    v_disabled TEXT[];
BEGIN
    FOR r IN
        SELECT c.oid AS relid, c.relname
          FROM pg_catalog.pg_class AS c
          JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
          JOIN pg_catalog.pg_attribute AS a
            ON a.attrelid = c.oid AND a.attname = 'stamp' AND NOT a.attisdropped
         WHERE n.nspname = 'public'
           AND c.relkind IN ('r', 'p')
         ORDER BY c.relname
    LOOP
        v_disabled := ARRAY[]::TEXT[];

        FOR t IN
            SELECT tg.tgname
              FROM pg_catalog.pg_trigger AS tg
             WHERE tg.tgrelid = r.relid
               AND NOT tg.tgisinternal
               AND tg.tgenabled = 'O'
               AND tg.tgfoid = 'public.trg_set_stamp()'::regprocedure
        LOOP
            EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER %I', r.relname, t.tgname);
            v_disabled := v_disabled || t.tgname::TEXT;
        END LOOP;

        EXECUTE format(
            'UPDATE public.%I
                SET stamp = public.hope_normalize_legacy_stamp(stamp)
              WHERE stamp ~ %L',
            r.relname,
            '^(ADD|EDIT|DELETE|RESTORE) ');

        FOR i IN 1 .. COALESCE(array_length(v_disabled, 1), 0) LOOP
            EXECUTE format('ALTER TABLE public.%I ENABLE TRIGGER %I', r.relname, v_disabled[i]);
        END LOOP;
    END LOOP;
END;
$$;

-- Rollback (forward-only projects should apply a new migration instead):
--   re-apply audit_stamp() from 20261104233314_hope_audit_stamp_auth_uuid.sql,
--   DROP FUNCTION public.hope_normalize_legacy_stamp(TEXT),
--   DROP FUNCTION public.hope_format_stamp(TEXT, TEXT, TIMESTAMP WITHOUT TIME ZONE).
--   Converted stamps are not converted back.
