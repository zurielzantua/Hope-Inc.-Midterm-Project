# Sprint 2 demo script — Customers, Products and Price History

Run on the local stack after `npx supabase db reset`, signed in as a Superadmin, then as a User
with Customer and Product access only. All data is synthetic.

1. **Customers (manager view):** show Active / Inactive / All with counts; type in the search box and
   show the list filtering as you type.
2. **Add a customer:** point out that required fields are marked *, save one with COD payment terms,
   and show the Stamp `CREATED <account> <date time>`.
3. **Edit, Delete, Restore:** each action updates the Stamp; the deleted row stays visible and shaded,
   and Edit is hidden until it is restored.
4. **Products:** open a product's **Prices**. Add a price effective today, then a later one; the
   Product list shows the price in force today.
5. **Delete rules:** try to delete a product that still has active prices; it is refused with a clear message.
6. **User view:** sign in as the User. Only active rows appear, without Status, Stamp or status tabs;
   Price History actions are not available.
7. **Evidence:** `node scripts/check-sprint2-access.mjs` (S2-TST-07) and
   `supabase/checks/customer_product_integrity.sql` (S2-DBA-08) both pass.
