# S3-TST-02 — Employee list, form, and profile verification

Issue: [#118](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/118).
Run: 2026-12-09, `ed1f583` and local Supabase with the HR demo fixtures.

| ID | Reproduction and expected result | Observed |
| --- | --- | --- |
| HR-E01 | Request `GET /api/employee` as Admin; exercise code/name filtering using the list suite. | Pass — live request returned 200; automated filtering and search passed. |
| HR-E02 | Compare seeded separated `Q9002` with soft-deleted `Q9003`. Separation should not itself mean deletion. | Pass — `s3_dba_05_hr_demo_seed.sql` verified the rows and independent flags. |
| HR-E03 | Submit a separation date before hire, or a birth date after hire, using the form handler fixtures. | Pass — invalid ordering was rejected; the database constraint also rejected separation before hire. |
| HR-E04 | Compare manager and User list fields, then submit a write without the required right. | Pass — the list suite verified no User birth-date exposure; mutation tests denied unauthorized requests independently of buttons. |
| HR-E05 | Open the profile fixtures for active and deleted records. | Pass — profile and status suites verified the displayed position and manager-only restore path. |

Re-run `node --test tests/s3-dev0{3,4,5,7}-*.test.mjs` and run
`s3_dba_02_employee_sepdate.sql` and `s3_dba_05_hr_demo_seed.sql` via `psql`
against the migrated, seeded local database. The hosted profile and forms
were outside this run.
