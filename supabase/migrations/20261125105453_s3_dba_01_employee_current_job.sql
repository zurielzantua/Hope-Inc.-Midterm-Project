-- S3-DBA-01: derive the current employee position from effective Job History.
-- S3-DBA-02 enforces one Job History row per employee/effective date.
CREATE VIEW public.employee_current_job
WITH (security_invoker = true)
AS
SELECT employee.empno,
       assignment.jobcode,
       job.jobdesc,
       assignment.deptcode,
       department.deptname,
       assignment.effdate
  FROM public.employee
  LEFT JOIN LATERAL (
      SELECT history.jobcode,
             history.deptcode,
             history.effdate
        FROM public.jobhistory AS history
       WHERE history.empno = employee.empno
         AND NOT history.is_deleted
         AND history.effdate <= (statement_timestamp() AT TIME ZONE 'Asia/Manila')::date
       ORDER BY history.effdate DESC
       LIMIT 1
  ) AS assignment ON true
  LEFT JOIN public.job ON job.jobcode = assignment.jobcode
  LEFT JOIN public.department ON department.deptcode = assignment.deptcode;

REVOKE ALL ON TABLE public.employee_current_job FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.employee_current_job TO service_role;

COMMENT ON VIEW public.employee_current_job IS
    'Latest non-deleted job history effective on or before today in Asia/Manila; no salary fields; restricted to trusted server queries.';
