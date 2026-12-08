# S3-TST-04 — HR rights and salary visibility

Issue: [#110](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/110).
Run: 2026-12-09, `ed1f583`, seeded local Supabase and the local app.

| Role and case | Expected | Observed |
| --- | --- | --- |
| User with no HR write grant; request a history create action. | Denied before a row is written. | Pass — live `POST /api/employee/Q9001/history` returned 403. |
| User without View Job History; visit the employee/history or history edit routes. | No salary or history data. | Pass at handler/page-test level — denied before querying history, with no salary sent. |
| User with View Job History and no history write right. | Can read authorized history but cannot mutate it. | Pass in history view and mutation suites; rights checked independently. |
| Admin/Superadmin and ordinary data role. | Managers see authorized fields; lower-privilege database paths do not expose salary. | Pass — salary-access SQL and employee-role fixtures passed. |

Re-run `node --test tests/s3-dev06-job-history*.test.mjs
tests/s3-dev07-employee-profile.test.mjs` on one command line, then execute
`supabase/tests/s3_dev08_hr_salary_access.sql` with `psql`. The local
write-denial probe did not attempt to change an existing employee. Repeat the
role walkthrough in the submitted browser environment.
