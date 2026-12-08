# HOPE ERP: UI inventory (baseline before the redesign)

Target: the local integrated production build at `http://127.0.0.1:3000`; source reference: redesign base `ed1f583`. This is a historical map of the baseline and uses the baseline labels and controls.

Legend: **V** = seen in the browser during this audit (screenshot in `before/`). **S** = taken from the source only.
Roles: **SA** = Superadmin, **A** = Admin, **U** = User. "Managers" means SA + A (`isManager = role === 'admin' || role === 'superadmin'`).
Guide references point to the Student Guide (`guide.txt`): § = section, Fig = figure.

## 1. Routes (all 41 `page.tsx` files)

### Public / auth
| Route | Purpose | Roles | Actions / forms / dialogs | Guide | Seen |
|---|---|---|---|---|---|
| `/` | Landing page with an embedded auth panel | public | Header: Modules / Security / Contact anchors, Sign In, Register. Hero CTAs. Auth panel with Login / Register tabs: email + password, "Forgot password?", Sign in, "Continue with Google" (disabled with a note when not configured). Register form: first, last, email. | §3.1 Fig 2–4 | V |
| `/forgot-password` | Request a reset link | public | Email field, "Send reset link", "Return to sign in" | §3.1 Fig 5 | V |
| `/reset-password` | Set a new password from the e-mailed link | public (token) | New password form | §3.1 Fig 5 (reset link) | S |
| `/set-password` | First-password setup after invitation or approval | public (token) | First-password form | §3.8 (setup invitation) | S |

### ERP shell (every `/erp/**` page)
Sidebar (`aside` > `nav[aria-label="ERP navigation"]`) has the brand, then Dashboard, then MODULES (only the modules the role or rights allow), then ADMINISTRATION (User Management for SA/A; System Settings for SA only), then the user card and Sign out. Above the content: a user bar (name · email · role pill) and, on most pages, a dark "HOPE, INC. / ERP SYSTEM · ERP · <PAGE>" banner. Shell: `app/erp/erp-shell.tsx`. Global loading state: `app/erp/loading.tsx` ("Loading your workspace…", role=status). Not-found: `app/erp/not-found.tsx`. Guide: §3.2 Fig 6–8. **V**

| Route | Purpose | Roles | Actions / forms / dialogs | Guide | Seen |
|---|---|---|---|---|---|
| `/erp` | Dashboard | SA, A, U (text differs by role) | Six stat cards (U sees only the stats for modules they can open). Quick Actions (8 links; U gets greyed, disabled items such as Add Product and Human Resources). Module cards with "Open module". | §3.2 Fig 6/7/8 | V (all 3 roles) |
| `/erp/[...rest]` and `/erp/modules/[moduleCode]` | Unknown or forbidden module → `notFound()` → "This page isn't available for your account" + Back to Dashboard | any | — | §3.2 ("menu follows role") | V (SA `/erp/nope`, U HR) |

### Customers (§3.3, Fig 9/10)
| Route | Purpose | Roles | Actions | Seen |
|---|---|---|---|---|
| `/erp/modules/customer` | List and search | module access. Managers: Active/Inactive/All tabs with counts, Status + Stamp columns, inactive rows. U: active rows only, no Status/Stamp. | Add Customer (`add_customer`). Live search (URL `?q=`, clear ×). Row: Edit (`edit_customer`), Delete (`delete_customer`, `window.confirm`). Inactive row: **Restore** replaces Edit/Delete. No-results text. Success/error banner (role=status/alert). | V (SA all/inactive, A, U, U no-results) |
| `/erp/modules/customer/new` | Add form | `add_customer` | Cust No, Name, Address, Pay Terms (select). Cancel / Add Customer. "Rights & validation" aside. Error banner role=alert. | V |
| `/erp/modules/customer/[custNo]/edit` | Edit form | `edit_customer` | Same fields (Cust No read-only). Read-only "Status / Stamp (system)" block for managers. | V |

### Products (§3.4, Fig 11–14)
| Route | Purpose | Roles | Actions | Seen |
|---|---|---|---|---|
| `/erp/modules/product` | List with current price | module access. Manager extras as for Customers. | Add Product. Search. Row: Prices, Edit, Delete / Restore. A product without a current price shows "—". | V (SA, U) |
| `/erp/modules/product/new`, `/[prodCode]/edit` | Product form | `add_product` / `edit_product` | Code, description, unit | S |
| `/erp/modules/product/[prodCode]/price-history` | Price history ("Prices") | module access. Managers see tabs and Status/Stamp. | "Current price as of" card, + Add Price (`add_price`). Rows: Edit (`edit_price`), Delete (`delete_price`) / Restore. Back to Product Management (bottom link). | V |
| `…/price-history/new`, `…/price-history/[effectiveDate]/edit` | Price form | `add_price` / `edit_price` | Effective date, unit price | S |

### Human Resources (§3.5, Fig 15–22)
| Route | Purpose | Roles | Actions | Seen |
|---|---|---|---|---|
| `/erp/modules/human-resources` | Redirects to `/employees` (HR opens on Employees) | HR module | Tabs: Employees / Jobs / Departments | V |
| `…/employees` | Employee list | HR module; managers get tabs + Status/Stamp. Birth date is gated. | Add Employee. Search. Row: employee no. links to the profile; History, Edit, Delete / Restore. | V |
| `…/employees/new`, `…/[empNo]/edit` | Employee form | `add_employee` / `edit_employee` | Name, gender, birth date, hire date, separation date | V |
| `…/employees/[empNo]/profile` | Read-only profile + job history section | HR module (salary and birth date gated) | Edit Employee. "Current job / department" card. Job history table with tabs. Add History. | V |
| `…/employees/[empNo]/history` | Job history list (the **History** button) | `view_job_history` for salary; managers get tabs | Add History (`add_job_history`). Row: Edit / Delete / Restore. Links: Back to Employees, View employee profile. | V |
| `…/history/new`, `…/history/[jobCode]/[effectiveDate]` | Job history form | `add_job_history` / `edit_job_history` | Job, department, effective date, salary | S |
| `…/jobs`, `…/jobs/new`, `…/jobs/[jobCode]/edit` | Jobs lookup CRUD | HR module + job rights | Same list pattern | V (list) / S (forms) |
| `…/departments`, `…/departments/new`, `…/departments/[deptCode]/edit` | Departments lookup CRUD | HR module + department rights | Same list pattern | V (list) / S (forms) |

### Sales (§3.6, Fig 23–27)
| Route | Purpose | Roles | Actions | Seen |
|---|---|---|---|---|
| `/erp/modules/sales` | Sales list; Total = sum of active lines; a deleted sale shows $0.00 | module access. Managers get tabs + Status/Stamp + Payments. | Customer Balances + New Sale (managers / `add_sale`). Search. Row: Details (`view_sale_detail`), Payments (managers), Edit, Delete / Restore. U sees the note "Payments and balances are managed by Admin and Superadmin accounts only…". | V (SA, SA inactive, A, U) |
| `/erp/modules/sales/new` | New sale header | `add_sale` | Transaction No (auto, read-only), Sales Date, Customer select, Employee select (eligible on that date). Cancel / Save Sale. | V |
| `/erp/modules/sales/[transactionNo]/edit` | Edit header | `edit_sale` | Same | S |
| `/erp/modules/sales/[transactionNo]/details` | Sale lines | `view_sale_detail` | Sale total card, Payments link, inline "Add Sale Detail" form (product + quantity, `add_sale_detail`). Line rows: Edit / Delete / Restore. Tabs for managers. | V |
| `…/details/[productCode]` | Edit a line | `edit_sale_detail` | Product, quantity | S |
| `/erp/modules/sales/[transactionNo]/payments` | Payments | **managers only** (rights catalogue has no payment right) | Total / Payments / Balance summary. Record Payment form (OR No, date, amount). Payment rows: Delete / Restore. | V |
| `/erp/modules/sales/customer-balances` | Balance per customer | managers only | Read-only table | V |

### Reports (§3.7, Fig 28–34)
| Route | Purpose | Roles | Actions | Seen |
|---|---|---|---|---|
| `/erp/modules/reports` | Report index in §3.7 order | lists only the reports granted (U); managers see all 7 | Card links | V (SA, A, U) |
| `/erp/modules/reports/[reportCode]` | top-customers, product-master-list, top-products, active-employees, all-employees, employee-job-history, top-sales | per-report right, re-checked on the server | From / To / Top N + Run Report (top-* reports). Employee select + View Report (EJH). Print, Save as PDF (hint text). Sidebar and header hidden in print. | V (top-customers, EJH) |

### Administration
| Route | Purpose | Roles | Actions | Seen |
|---|---|---|---|---|
| `/erp/users` | User Management | SA, A (U is silently redirected to `/erp`) | + Add User (dialog). Search, Status filter, Role filter. Row actions depend on role (below). Notices role=status/alert. | V (SA, A, U redirect) |
| Rights dialog | 36 rights grouped by module: module checkbox + All / None, disabled children while the module is off | SA, A on User rows | Cancel, Save rights, Escape closes. role=dialog, aria-modal, aria-labelledby. | V |
| `/erp/settings` | System Settings (one card and an "Open Audit Log" button) | **SA only** (others get a "Superadmin only" page) | — | V |
| `/erp/settings/audit-log` | Audit log viewer | **SA only** | Filters: Actor, Action, Table, Record Key, From/To (Manila date). Filter, Clear, Next (pagination). Table: Time, Actor, Action, Table, Record Key. | V |

## 2. Navigation hierarchy
```
/ (landing) ─ Sign in ─▶ /erp (Dashboard)
                         ├─ Customer Management ─ list ─▶ new | [id]/edit
                         ├─ Product Management ─ list ─▶ new | [id]/edit | [id]/price-history ─▶ new | [date]/edit
                         ├─ Human Resources ─▶ tabs: Employees | Jobs | Departments
                         │     Employees ─▶ new | [id]/edit | [id]/profile | [id]/history ─▶ new | [job]/[date]
                         ├─ Sales Management ─ list ─▶ new | [tr]/edit | [tr]/details ─▶ [product] | [tr]/payments
                         │                          └▶ customer-balances
                         ├─ Reports ─▶ [reportCode] (7)
                         ├─ User Management (SA, A) ─▶ Add/Edit user dialog, Rights dialog
                         └─ System Settings (SA) ─▶ Audit Log
```
There are no breadcrumbs. The banner's "ERP · <MODULE>" is static text, not a link. Back links are inconsistent: "← Sales", "← Reports", "Back to Employees" at the top; "Back to Product Management" at the bottom. HR has a second-level tab bar. Status tabs are links (`?status=` or `?recordStatus=`).

## 3. Security-sensitive interactions (must keep exact behaviour)
| Interaction | Current behaviour | Seen |
|---|---|---|
| Sign in / Google / Register | Register always creates a User (Pending until approved). Google is disabled with a note when not configured. Credentials are never placed in the URL (commit 902d49f). | V / S |
| Forgot / reset / set password | Token pages. Neutral message (no account enumeration). | V / S |
| Delete / Restore of any record | Soft delete through `window.confirm`, then a status change. Restore appears only on inactive rows, for managers. | S (V buttons) |
| Approve (SA) | **Runs immediately, no confirmation.** Also sends the setup invitation. | S / V button |
| Make Admin (SA) | **Privilege escalation in one click, no confirmation.** | S / V button |
| Block / Unblock | **Runs immediately, no confirmation.** SA cannot block self. | S / V button |
| Rights dialog | Save rights only on click. Cancel / Escape discards. A disabled module disables its children. | V |
| Admin view of Users | Superadmin rows hidden. Other Admin rows show "—" (verified). No Make Admin / Approve for Admin. | V |
| Payments / balances | Managers only. U sees an explanatory note. | V |
| Salary, birth date | Gated by `view_job_history` / manager role (server-side). | S |
| Settings / Audit log | SA only, enforced by a server-side gate page. The audit log hides payloads ("Sensitive record payloads are not shown"). | V |
| Forbidden module URL | `notFound()` → "This page isn't available for your account" (no data leak). | V |

## 4. States: present vs missing
| State | Present | Missing / weak |
|---|---|---|
| Loading | One global `erp/loading.tsx` text line. Users table "Loading users…". Rights dialog "Loading permissions…". Search input `aria-busy`. | No skeletons. During loading the users table shows headers with an empty body. Reports show no loading state while running. |
| Empty (no rows at all) | Generic "No … match this search." / product text | No empty state with a next action (e.g. "No customers yet → Add Customer"). Inactive tab with 0 rows shows the same generic text. |
| No results (search) | "No customers match this search." + "Only active customers are shown." (V, U) | No "Clear search" action in the empty state (only the × in the input). Not announced (no role=status on the result count). |
| Error | role=alert banners on forms and lists. Server gate pages. | No inline per-field errors (`aria-invalid` exists only on landing Register). No error summary or focus move. No `error.tsx` route boundary. |
| Success | role=status banners after redirect (`?saved=` style) on lists, plus the Users notice | Placement varies. Some pages have no success message after delete/restore (relies on reload). |
| Submitting | "Saving…" + `disabled` + `aria-busy` on forms and status actions | Rights dialog OK. Approve / Block / Make Admin only disable the buttons through `busy`. |
| Unauthorized | Three different patterns: not-found card (modules), "Superadmin only" card (settings), silent redirect to dashboard (U → `/erp/users`) | Inconsistent (see audit). |
| Pagination | Audit log only (Next) | Lists render every row (Sales 134, Customers 94) with no pagination or row count. |

## 5. MUST preserve (checklist for every redesign agent)
1. Status tabs Active / Inactive / All **with counts**, managers only; U sees active rows only.
2. Status + Stamp columns for managers only. The Stamp text format is "ACTION actor date time".
3. Inactive rows shaded **and** readable. **Restore** replaces Edit/Delete. The label is "Delete" (not "Deactivate").
4. HR opens on Employees with tabs Employees / Jobs / Departments. The **History** button. The profile page and the History page both exist.
5. Sale Total = sum of active lines. A deleted sale shows **$0.00**. Transaction No is auto-assigned and read-only. Employee list = eligible on the sales date.
6. Payments and Customer Balances for managers only, plus the User explanatory note.
7. Reports: the §3.7 order (Top Customers, Product Master List, Top Products, Active Employees, All Employees, Employee Job History, Top Sales), their columns and inputs, Print + Save as PDF with the hint, and `print:hidden` on the sidebar, header and buttons.
8. Rights dialog: 36 rights in 5 module boxes, module checkbox, All / None, disabled children while the module is off.
9. User Management: Superadmin rows hidden from Admin, Admin rows "—" for Admin, Approve / Make Admin for SA only, SA cannot block self.
10. Settings + Audit Log for SA only, enforced by the server gate. No payloads in the audit log.
11. Dashboard: role-based stats, sidebar and Quick Actions. The U Quick Actions grey out unavailable items (Guide Fig 8).
12. Currency "$". Manila-time stamps in the audit log.
13. Salary / birth date gating. Server-side refusals stay (hiding a button is only a courtesy).
14. The `window.confirm` confirmations may be replaced only by an accessible dialog with the same wording and the same effect.
