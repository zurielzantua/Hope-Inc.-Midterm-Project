# HOPE ERP redesign verification

## Evidence

The local evidence bundle is `/tmp/opencode/hope-erp-redesign/` on the development machine. `before/` contains 85 baseline screenshots from the integrated Sprint 1–4 build. `after/` contains 75 screenshots of the redesign, including desktop and phone views for all three roles. Most pairs use the same role, screen and width in the filename, such as `sa-products-390.png`; baseline captures include full-page images, while after captures use the visible viewport. `top-customers.pdf` is a browser-generated print sample, and `*-checks.txt` lists the runtime assertions. Authenticated images and the PDF remain local because they contain account and business data.

Start with the [baseline audit](audit.md), [route and role inventory](inventory.md) and [design system](../../../DESIGN.md). The redesigned app was served locally from the production build against the existing local Supabase instance.

## Workflow coverage

| Workflow | Evidence to review |
|---|---|
| Public entry, account access and recovery | Sign-in form and Forgot password are available from the public page. Approval copy explains the first-password flow. Authentication endpoints, Google configuration, and session handling use the existing code. |
| Customers | Compare desktop and phone list views. Check the search/clear state, manager tabs, active-only User view, add/edit form presentation, and focus on Cancel when opening a Delete confirmation. |
| Products and Price History | Compare Product Management and Price History. Current/Scheduled labels use the server’s effective dates. Manager Status/Stamp remain visible; the partial-access User can read products without product mutations. |
| HR | Inspect Employees, Jobs and Departments; compare separated employment with inactive records. Verify the directory, profile and history in the manager session and the unavailable HR route in the restricted User session. |
| Sales | Check the auto-assigned transaction number, date-dependent salesperson selection, line-item price preview, recorded unit-price display, and totals. For the legacy demo transaction `TR000001`, the page and a read-only SQL comparison showed four active lines, a `$3,284.70` total and an `$8.37` recorded unit price for `AK0002`. Payments and Customer Balances still require a manager. |
| Reports | The directory preserves the Student Guide order. Run Top Customers with Top N set to five; the report, applied criteria and generation date appear in the PDF while the editor and sidebar do not. |
| Account administration | Compare Admin and Superadmin visibility. Open the rights editor for the QA User, change a draft right, review the named changes, then cancel. Verify the Audit Log is denied to an Admin and that record payloads remain excluded. |

Browser checks used existing fixture data. They exercised navigation, searches, report execution and confirmation/cancel paths. Successful data-changing operations were verified by the existing automated tests rather than by confirming destructive or privilege-changing actions against the shared local database. Google OAuth and delivery of password emails were outside this browser pass.

## Accessibility and regression checks

| Check | Result |
|---|---|
| `node --test tests/*.test.mjs` | 546 passed, zero failed; route, role and data assertions retained as test markup was updated. |
| `tsc --noEmit --incremental false`, `next build` | Both passed. The build retains the pre-existing Next.js 16 warning about React 18 support. |
| Horizontal reflow | Overview, Product Management, Sales, Add Employee and Top Customers were checked at 360, 390, 768, 1024, 1280, 1440 and 1920 px. No page-level overflow in these samples; wide tables scroll within the named region. |
| Mobile drawer | Focus moved into the drawer, the workspace behind it became inert, Escape returned focus, and reduced-motion emulation disabled the slide transition. |
| Permission editor | The native modal contained keyboard focus. The test counted five module checkboxes and 36 action checkboxes, verified the unsaved state and named confirmation, and used Escape twice to return to the Rights button. No permission changes were saved. |
| Print output | `pdftotext` found the Top Customers title, applied Top 5 and generation date and found no workspace navigation or print/form controls. The sample is one letter-size page. |
| Contrast, semantics and targets | Measured palette samples are in `DESIGN.md`; browser and source checks covered heading count, labelled controls, status text, scroll regions and key focus paths. Full screen-reader and zoom testing remain open. |
| Changed-file scope | Comparing against `ed1f583` shows no changes in `app/api/`, `lib/`, `supabase/` or `proxy.ts`. |
