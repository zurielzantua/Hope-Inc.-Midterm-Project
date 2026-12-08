-- S3-DBA-06: speed up active child checks used when deactivating HR parents.
-- The partial predicate matches trg_check_children() exactly.
CREATE INDEX jobhistory_active_deptcode_idx
    ON public.jobhistory (deptcode)
    WHERE NOT is_deleted;

CREATE INDEX jobhistory_active_jobcode_idx
    ON public.jobhistory (jobcode)
    WHERE NOT is_deleted;

-- Exclude historical soft-deleted rows from the effective-date lookup.
CREATE INDEX jobhistory_active_empno_effdate_idx
    ON public.jobhistory (empno, effdate DESC)
    WHERE NOT is_deleted;
