BEGIN;

-- S4-DBA-01 fix: restore the HopeDB Price History row that the base migration
-- dropped, and backfill the Sale Detail unit-price snapshots it left NULL.
--
-- HopeDB_audit.sql.txt line 1038:
--   INSERT INTO priceHist VALUES('2011-02-01','NB0005', 1184.72);
-- 20261019000001_hope_base_tables.sql omitted that row, so the 26 active
-- NB0005 lines on TR000075..TR000124 (all dated on/after 2011-02-01) had no
-- eligible price. The 20261125153010 snapshot migration therefore left their
-- unitprice NULL, and those Sales showed "Price unavailable", had NULL totals
-- and balances, and dropped out of the Top reports.
--
-- The unit-price snapshot is a deliberate deviation from the guide's "derived
-- data is not stored" rule (guide §2.2). It freezes the price effective on the
-- Sale date so later Price History corrections cannot rewrite past Sales. This
-- backfill only fills the missing snapshots from the restored effective price.
-- No existing non-NULL snapshot is changed.
--
-- Snapshot trigger handling: salesdetail_biu_snapshot_unitprice (created by
-- 20261125153010 and possibly redefined by the S4-DEV-01 header-edit
-- migration) rejects UPDATEs that change unitprice
-- (sale_detail_unitprice_immutable). The migration runs as the table owner, so
-- that one trigger is disabled only for the backfill when it exists, then
-- re-enabled in the same transaction. The stamp and audit triggers stay active,
-- so every backfilled line gets an EDIT stamp and an audit_log row.
-- Idempotent: the row insert uses ON CONFLICT DO NOTHING and the backfill only
-- touches NULL snapshots.

LOCK TABLE public.salesdetail, public.sales, public.pricehist
    IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (DATE '2011-02-01', 'NB0005', 1184.72)
ON CONFLICT (effdate, prodcode) DO NOTHING;

DO $migration$
DECLARE
    v_has_trigger boolean;
    v_remaining integer;
BEGIN
    SELECT EXISTS (
        SELECT 1
          FROM pg_catalog.pg_trigger
         WHERE tgrelid = 'public.salesdetail'::regclass
           AND tgname = 'salesdetail_biu_snapshot_unitprice'
           AND NOT tgisinternal
    ) INTO v_has_trigger;

    IF v_has_trigger THEN
        EXECUTE 'ALTER TABLE public.salesdetail DISABLE TRIGGER salesdetail_biu_snapshot_unitprice';
    END IF;

    UPDATE public.salesdetail AS d
       SET unitprice = priced.unitprice
      FROM (
          SELECT d2.transno, d2.prodcode, p.unitprice
            FROM public.salesdetail AS d2
            JOIN public.sales AS s ON s.transno = d2.transno
            CROSS JOIN LATERAL (
                SELECT h.unitprice
                  FROM public.pricehist_active AS h
                 WHERE h.prodcode = d2.prodcode
                   AND h.effdate <= s.salesdate
                 ORDER BY h.effdate DESC
                 LIMIT 1
            ) AS p
           WHERE d2.prodcode = 'NB0005'
             AND d2.unitprice IS NULL
             AND NOT d2.is_deleted
      ) AS priced
     WHERE d.transno = priced.transno
       AND d.prodcode = priced.prodcode
       AND d.unitprice IS NULL
       AND NOT d.is_deleted;

    IF v_has_trigger THEN
        EXECUTE 'ALTER TABLE public.salesdetail ENABLE TRIGGER salesdetail_biu_snapshot_unitprice';
    END IF;

    SELECT count(*)
      INTO v_remaining
      FROM public.salesdetail AS d
      JOIN public.sales AS s ON s.transno = d.transno
     WHERE d.prodcode = 'NB0005'
       AND d.unitprice IS NULL
       AND NOT d.is_deleted
       AND s.salesdate >= DATE '2011-02-01';
    IF v_remaining <> 0 THEN
        RAISE EXCEPTION 'S4-DBA-01: % active NB0005 lines still lack a unit-price snapshot', v_remaining;
    END IF;
END;
$migration$;

COMMIT;
