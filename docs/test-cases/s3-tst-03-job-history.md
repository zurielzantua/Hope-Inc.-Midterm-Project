# S3-TST-03 — Effective dates, position, and salary

Issue: [#113](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/113).
Run: 2026-12-09, `ed1f583` and local Supabase.

| ID | Reproduction and expected result | Observed |
| --- | --- | --- |
| JH-01 | Insert eligible, future and inactive history fixtures, including an older row created out of order; resolve the current job. | Pass — `s3_dba_01_employee_current_job.sql` returned the latest eligible active job/department, without exposing salary in the position view. |
| JH-02 | Insert a different job for the same employee/effective date; repeat against a soft-deleted row. | Pass — `s3_dba_02_job_history_unique_date.sql` rejected both duplicates. |
| JH-03 | Send bad link/salary input, then a valid salary edit through the handler suite. | Pass — invalid relationships or inputs were refused; the valid salary was normalized and was passed to the write adapter as expected. |
| JH-04 | Soft-delete/restore a history row and inspect the role-aware timeline and parent restrictions. | Pass — status and view fixtures passed; the SQL current-position test excluded deleted history and the parent-rules SQL test preserved references. |

Re-run `node --test tests/s3-dev06-job-history*.test.mjs` plus
`s3_dba_01_employee_current_job.sql`, `s3_dba_02_job_history_unique_date.sql`,
and `s3_dba_04_hr_parent_rules.sql` via `psql`. Screenshots of hosted job
history are not part of this local result.
