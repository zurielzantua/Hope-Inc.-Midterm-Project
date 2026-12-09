# Sprint 3 demo script — Human Resources

Run on the local stack after `npx supabase db reset` (HR demo data from S3-DBA-05).

1. **Departments and Jobs:** show the lists, add a department with a lowercase code (it is saved
   upper-case), then try a 4-character department code (refused).
2. **Employees:** search by name; switch to All and find Q9006, separated on 2021-06-30 and
   deleted, shown shaded without Edit.
3. **Date rules:** try a separation date before the hire date; it is refused with the guide message.
4. **Job History:** open an active employee; rows are newest first. Add a promotion with a salary;
   the profile's current job updates.
5. **Delete rules:** try to delete a job that active history still uses; it is refused.
6. **Rights:** sign in as a User without View Job History; job history and salary are not shown, and
   direct URLs are refused.
7. **Evidence:** `node scripts/check-sprint3-access.mjs` (S3-TST-07), `supabase/checks/hr_integrity.sql`
   (S3-DBA-07) and `supabase/checks/hr_soft_delete_consistency.sql` (S3-DBA-09) pass.
