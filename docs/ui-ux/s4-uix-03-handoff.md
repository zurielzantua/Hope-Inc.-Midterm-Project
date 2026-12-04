# S4-UIX-03 — Reports and Audit Viewer design

Issue: [#97 — Report screens and audit-viewer design](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/97)

## Artifact

PNG wireframe: [s4-uix-03-reports-audit-wireframes.png](s4-uix-03-reports-audit-wireframes.png) (1800 × 3600). It shows all seven reports and the Superadmin-only Audit Log Viewer, including report rights, filters, read-only results, print/PDF controls, and empty states. The HTML source remains alongside it for revision.

Figma: [HOPE ERP shared design file](https://www.figma.com/design/bPy58K38J2a2SS33RpSpa9/HOPE-ERP-%E2%80%94-S2-UIX-04-States), page **S4-UIX-02 Payment Wireframes**, image layer `s4-uix-03-reports-audit-wireframes`. It shares the page with the separate UIX-02 and UIX-04 PNG layers because the Team Starter file is limited to three pages.

## Requirement and implementation alignment

- Student Guide §3.7: Product Master List, Active Employees, All Employees, Employee Job History, Top Customers, Top Products, and Top Sales.
- Top Customers, Top Products and Top Sales use From, To and Top N (1–100); Job History uses an Employee selector.
- Report screens use the implementation's rights: `product_master_list`, `active_employees`, `all_employees`, `employee_job_history`, `top_customers`, `top_products`, and `top_sales`.
- Employee Job History salary and assignments require both `employee_job_history` and HR `view_job_history`; the design keeps salary out of the other employee reports.
- Audit Viewer filters match the local S4-DEV-08 screen: Actor, Action, Table, Record Key, From and To (Manila date). The view displays summary fields only and omits sensitive payloads.
- Result rows shown in the wireframes are explicitly illustrative placeholders, not QA evidence.

## Evidence and outstanding acceptance

- Criteria cross-checked against GitHub issue #97, Student Guide §3.7, and the current local S4-DEV-04/05/08 report and audit screens.
- The PNG is placed in the shared Figma file and was verified in a fresh browser tab. The sample rows are illustrative, not QA evidence.
- This branch is published for Elish's owner review. Design acceptance, teammate review and merge remain outstanding; the task is not complete. The PNG is a design artifact, not a built-screen usability test.
