# S3-TST-06 — HR defect verification

Issue: [#105](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/105).
Run: 2026-12-09, `ed1f583`, local Supabase and application.

| Severity if reproduced | Affected role / existing work | Reproduction | Expected / actual |
| --- | --- | --- | --- |
| High | Admin; [separation validation #119](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/119) | Try a separation date earlier than the hire date. | Reject without changing record; handler and `s3_dba_02_employee_sepdate.sql` passed. |
| High | User; [history visibility #107](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/107) | Compare history with/without its view right, and exercise the lower-privilege salary query. | The user without the right receives no history/salary; job history suite and `s3_dev08_hr_salary_access.sql` passed. |
| High | Admin and HR reports; [history date #125](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/125) | Insert duplicate same-effective-date history and insert a future-dated or deleted history fixture. | Duplicate rejected and current position excludes ineligible history; current-job and unique-date SQL checks passed. |
| Medium | Admin; [parent checks #117](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/117) | Delete a Job or Department while an active history row refers to it. | Rejected until the child is removed; transactional parent-rules assertions passed. |

No new HR defects were reproduced in these four rechecks. This is evidence for
the local build only. See S3-TST-01 through S3-TST-05 for paths and coverage
limits; leave hosted UI verification open until the grader's build is ready.
