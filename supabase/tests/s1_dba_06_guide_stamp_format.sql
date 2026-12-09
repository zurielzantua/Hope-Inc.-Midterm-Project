-- S1-DBA-06 guide stamp format regression test (Student Guide §2.3).
-- Run against an isolated Supabase database after all migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s1_dba_06_guide_stamp_format.sql
--
-- Checks:
--   * hope_format_stamp() writes "<CREATED|EDITED|DELETED|RESTORED> <actor> YYYY-MM-DD H:MI AM|PM"
--   * long actors are cut so every stamp fits VARCHAR(60)
--   * both legacy formats are converted, keeping verb, actor and minute; other
--     values are left alone and conversion is idempotent
--   * the stamp trigger writes the guide words for add/edit/delete/restore
--   * no stamp in any public table still uses a legacy format, and every
--     stamp trigger is enabled again after the migration rewrite
-- Everything rolls back.

\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE
    v_long TEXT := repeat('x', 70);
    v TEXT;
BEGIN
    IF public.hope_format_stamp('ADD', 'system', '2026-10-01 09:00') <> 'CREATED system 2026-10-01 9:00 AM' THEN
        RAISE EXCEPTION 'CREATED format: %', public.hope_format_stamp('ADD', 'system', '2026-10-01 09:00');
    END IF;
    IF public.hope_format_stamp('EDIT', 'user1', '2026-10-13 13:01') <> 'EDITED user1 2026-10-13 1:01 PM' THEN
        RAISE EXCEPTION 'EDITED format: %', public.hope_format_stamp('EDIT', 'user1', '2026-10-13 13:01');
    END IF;
    IF public.hope_format_stamp('DELETE', 'user2', '2026-10-13 13:01') <> 'DELETED user2 2026-10-13 1:01 PM' THEN
        RAISE EXCEPTION 'DELETED format wrong';
    END IF;
    IF public.hope_format_stamp('RESTORE', 'user1', '2026-10-13 00:05') <> 'RESTORED user1 2026-10-13 12:05 AM' THEN
        RAISE EXCEPTION 'RESTORED/midnight format: %', public.hope_format_stamp('RESTORE', 'user1', '2026-10-13 00:05');
    END IF;
    IF public.hope_format_stamp('EDIT', 'user1', '2026-10-13 12:30') <> 'EDITED user1 2026-10-13 12:30 PM' THEN
        RAISE EXCEPTION 'noon format wrong';
    END IF;

    v := public.hope_format_stamp('RESTORE', v_long, '2026-12-31 12:59');
    IF length(v) > 60 OR v <> 'RESTORED ' || repeat('x', 31) || ' 2026-12-31 12:59 PM' THEN
        RAISE EXCEPTION 'long actor not cut to fit VARCHAR(60): % (%)', v, length(v);
    END IF;

    -- Legacy compact 24-hour format.
    IF public.hope_normalize_legacy_stamp('EDIT admin.tester@hope.test 20261208 13:05')
       <> 'EDITED admin.tester@hope.test 2026-12-08 1:05 PM' THEN
        RAISE EXCEPTION 'compact legacy stamp not converted: %',
            public.hope_normalize_legacy_stamp('EDIT admin.tester@hope.test 20261208 13:05');
    END IF;
    IF public.hope_normalize_legacy_stamp('RESTORE 00000000-0000-0000-0000-00000000000a 20261208 00:01')
       <> 'RESTORED 00000000-0000-0000-0000-0000000 2026-12-08 12:01 AM' THEN
        RAISE EXCEPTION 'uuid legacy stamp not converted/cut: %',
            public.hope_normalize_legacy_stamp('RESTORE 00000000-0000-0000-0000-00000000000a 20261208 00:01');
    END IF;
    -- Legacy seeded 12-hour format.
    IF public.hope_normalize_legacy_stamp('ADD system 2026-12-08 01:15 AM') <> 'CREATED system 2026-12-08 1:15 AM' THEN
        RAISE EXCEPTION 'seed legacy stamp not converted';
    END IF;
    IF public.hope_normalize_legacy_stamp('DELETE system:postgres 2026-12-08 12:40 PM')
       <> 'DELETED system:postgres 2026-12-08 12:40 PM' THEN
        RAISE EXCEPTION 'seed legacy PM stamp not converted';
    END IF;
    -- Already-converted and unknown values are untouched.
    IF public.hope_normalize_legacy_stamp('EDITED user1 2026-10-13 1:01 PM') <> 'EDITED user1 2026-10-13 1:01 PM'
       OR public.hope_normalize_legacy_stamp('ADD something odd') <> 'ADD something odd'
       OR public.hope_normalize_legacy_stamp(NULL) IS NOT NULL THEN
        RAISE EXCEPTION 'normalization is not idempotent / conservative';
    END IF;
END;
$$;

-- Trigger path.
CREATE TEMP TABLE s1dba06_stamp_probe (
    probe_id   integer PRIMARY KEY,
    note       text,
    is_deleted boolean NOT NULL DEFAULT false,
    stamp      varchar(60)
);
CREATE TRIGGER s1dba06_stamp_probe_stamp
    BEFORE INSERT OR UPDATE ON s1dba06_stamp_probe
    FOR EACH ROW EXECUTE FUNCTION public.trg_set_stamp();

SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
DECLARE
    v_pattern CONSTANT TEXT := ' [0-9]{4}-[0-9]{2}-[0-9]{2} ([1-9]|1[0-2]):[0-5][0-9] (AM|PM)$';
    v TEXT;
BEGIN
    INSERT INTO s1dba06_stamp_probe (probe_id) VALUES (1);
    SELECT stamp INTO v FROM s1dba06_stamp_probe;
    IF v !~ ('^CREATED system:[^ ]+' || v_pattern) THEN
        RAISE EXCEPTION 'insert stamp: %', v;
    END IF;

    UPDATE s1dba06_stamp_probe SET note = 'x';
    SELECT stamp INTO v FROM s1dba06_stamp_probe;
    IF v !~ ('^EDITED system:[^ ]+' || v_pattern) THEN
        RAISE EXCEPTION 'edit stamp: %', v;
    END IF;

    UPDATE s1dba06_stamp_probe SET is_deleted = true;
    SELECT stamp INTO v FROM s1dba06_stamp_probe;
    IF v !~ ('^DELETED system:[^ ]+' || v_pattern) THEN
        RAISE EXCEPTION 'delete stamp: %', v;
    END IF;

    UPDATE s1dba06_stamp_probe SET is_deleted = false;
    SELECT stamp INTO v FROM s1dba06_stamp_probe;
    IF v !~ ('^RESTORED system:[^ ]+' || v_pattern) THEN
        RAISE EXCEPTION 'restore stamp: %', v;
    END IF;
END;
$$;

-- Existing data was normalized and the stamp triggers are back on.
DO $$
DECLARE
    r RECORD;
    v_n BIGINT;
BEGIN
    FOR r IN
        SELECT c.relname
          FROM pg_catalog.pg_class AS c
          JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
          JOIN pg_catalog.pg_attribute AS a
            ON a.attrelid = c.oid AND a.attname = 'stamp' AND NOT a.attisdropped
         WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    LOOP
        EXECUTE format(
            'SELECT count(*) FROM public.%I WHERE stamp ~ %L OR stamp ~ %L',
            r.relname,
            '^(ADD|EDIT|DELETE|RESTORE) .+ [0-9]{8} [0-9]{2}:[0-9]{2}$',
            '^(ADD|EDIT|DELETE|RESTORE) .+ [0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{1,2}:[0-9]{2} (AM|PM)$')
          INTO v_n;
        IF v_n > 0 THEN
            RAISE EXCEPTION '% still has % legacy stamp(s)', r.relname, v_n;
        END IF;
    END LOOP;

    SELECT count(*) INTO v_n
      FROM pg_catalog.pg_trigger AS tg
      JOIN pg_catalog.pg_class AS c ON c.oid = tg.tgrelid
      JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND tg.tgfoid = 'public.trg_set_stamp()'::regprocedure
       AND tg.tgenabled <> 'O';
    IF v_n > 0 THEN
        RAISE EXCEPTION '% stamp trigger(s) left disabled', v_n;
    END IF;
END;
$$;

ROLLBACK;
