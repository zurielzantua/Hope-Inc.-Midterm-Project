BEGIN;

INSERT INTO public.customer (custno, custname, address, payterm, is_deleted)
VALUES
    ('D5C01', 'Demo Customer One', '1 Example Road, Sample City', 'COD', false),
    ('D5C02', 'Demo Customer Two', '2 Example Road, Sample City', '30D', false),
    ('D5C03', 'Sample Customer Old', '3 Example Road, Sample City', '45D', false);

INSERT INTO public.product (prodcode, description, unit, is_deleted)
VALUES
    ('D5P001', 'Demo Widget Alpha', 'ea', false),
    ('D5P002', 'Demo Future Item', 'pc', false),
    ('D5P003', 'Demo No Price Item', 'mtr', false),
    ('D5P004', 'Demo Inactive Item', 'pkg', false),
    ('D5P005', 'Demo Liquid Item', 'ltr', false);

-- Fixed dates support repeatable as-of checks without depending on the run date.
INSERT INTO public.pricehist (effdate, prodcode, unitprice, is_deleted)
VALUES
    (DATE '2024-01-01', 'D5P001', 10.00, false),
    (DATE '2024-07-01', 'D5P001', 12.50, false),
    (DATE '2024-10-01', 'D5P001', 11.00, true),
    (DATE '2035-01-01', 'D5P001', 15.00, false),
    (DATE '2035-01-01', 'D5P002', 99.00, false),
    (DATE '2024-01-01', 'D5P004', 5.00, true),
    (DATE '2024-01-01', 'D5P005', 7.99, false);

-- DBA-04 permits deactivation only after all child history rows are inactive.
UPDATE public.customer
   SET is_deleted = true
 WHERE custno = 'D5C03';

UPDATE public.product
   SET is_deleted = true
 WHERE prodcode = 'D5P004';

COMMIT;

-- S4-DBA-05: guide §3.6 deleted-Sale example (Figure 23: a deleted Sale whose
-- Total shows $0.00). Synthetic demonstration data only. Separate transaction
-- so the S2/S3 fixture blocks above stay independent.
BEGIN;

-- Next number after the fixed legacy Sales (TR000001-TR000124) and Payments
-- (OR000001-OR000165) so the app's TR###### / OR###### formats still apply.
INSERT INTO public.sales (transno, salesdate, custno, empno, is_deleted)
VALUES ('TR000125', DATE '2024-08-01', 'D5C01', '00005', false);

-- Lines are created while the Sale is active (D5P001 = 12.50, D5P005 = 7.99 on
-- 2024-08-01), so a Restore brings back a fully priced Sale.
INSERT INTO public.salesdetail (transno, prodcode, quantity, is_deleted)
VALUES
    ('TR000125', 'D5P001', 2.00, false),
    ('TR000125', 'D5P005', 1.00, false);

INSERT INTO public.payment (orno, paydate, amount, transno, is_deleted)
VALUES ('OR000166', DATE '2024-08-01', 10.00, 'TR000125', false);

-- Delete rules: Payments and Details first, then the Sale header.
UPDATE public.payment SET is_deleted = true WHERE transno = 'TR000125';
UPDATE public.salesdetail SET is_deleted = true WHERE transno = 'TR000125';
UPDATE public.sales SET is_deleted = true WHERE transno = 'TR000125';

-- Guide §2.3 stamp "DELETED system YYYY-MM-DD H:MI AM" (Asia/Manila), the same
-- text S1-DBA-06 hope_format_stamp() produces, written explicitly so the demo
-- shows the guide format whichever audit_stamp() version is installed. Only the
-- stamp triggers are paused (inside this transaction); stamp-only updates are
-- not audit-logged.
ALTER TABLE public.sales DISABLE TRIGGER sales_biu_stamp;
ALTER TABLE public.salesdetail DISABLE TRIGGER salesdetail_biu_stamp;
ALTER TABLE public.payment DISABLE TRIGGER payment_biu_stamp;

UPDATE public.sales
   SET stamp = 'DELETED system ' || to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD FMHH12:MI AM')
 WHERE transno = 'TR000125';
UPDATE public.salesdetail
   SET stamp = 'DELETED system ' || to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD FMHH12:MI AM')
 WHERE transno = 'TR000125';
UPDATE public.payment
   SET stamp = 'DELETED system ' || to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD FMHH12:MI AM')
 WHERE transno = 'TR000125';

ALTER TABLE public.sales ENABLE TRIGGER sales_biu_stamp;
ALTER TABLE public.salesdetail ENABLE TRIGGER salesdetail_biu_stamp;
ALTER TABLE public.payment ENABLE TRIGGER payment_biu_stamp;

-- S4-DEV-01 numbers new Sales from a sequence set during migration; move it
-- past the demo Sale when that sequence is installed.
DO $seq$
BEGIN
    IF to_regclass('public.sales_transno_seq') IS NOT NULL THEN
        PERFORM setval(
            'public.sales_transno_seq',
            GREATEST(
                (SELECT COALESCE(MAX(substring(transno FROM '^TR([0-9]{6})$')::bigint), 0) + 1
                   FROM public.sales),
                (SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END
                   FROM public.sales_transno_seq)
            ),
            false);
    END IF;
END;
$seq$;

COMMIT;
