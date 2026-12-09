# S3-UIX-04 — HR high-fidelity mockup and developer handoff

Issue: [#120 — Hi-fi mockups and handoff notes](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/120)

## Artifact

Open `s3-uix-04-hr-hifi-handoff.html` in a browser. It consolidates the Department/Job lookup screens, Employee list and Add/Edit forms, and the Employee profile/Job History component using the current HR application visual tokens.

## Design and interaction specification

- Design tokens follow the app: Aptos/Segoe UI; navy `#163341`, teal `#0B6E75`, bronze `#C28C58`, cloud `#F4F7F8`; 37px controls; keyboard focus visible.
- Admin/Superadmin see inactive rows plus Status/Stamp and may restore. Users see active records only without those administrative fields.
- Department uses Code/Name; Job uses Code/Description. Codes remain immutable during edit. Unique-code errors remain next to the field.
- Department Code is 1–3 letters/numbers and unique; Department Name is at most 20 characters. Job Code is 1–4 letters/numbers and unique; Description is at most 20 characters. Both codes are read-only during edit.
- Employee No. is a unique 1–5 character alphanumeric/hyphen identifier and is read-only during edit. First/Last Name are required (15 characters each); Gender is M/F; Hire Date is required; Separation Date is optional and cannot precede Hire Date.
- Birth Date is Admin/Superadmin-only. Current Job/Department, Job History and Salary read access requires HR `view_job_history`; the server omits unauthorized data. A user with Add Job History may enter salary on a new record; without View Job History, the Edit form omits salary and preserves the existing value.
- Each Add/Edit/Delete action keeps its own HR right; restore is manager-only and only valid when parent Employee, Job and Department rows are active. History uniqueness is one Employee entry per effective date.
- History is chronological by effective date. The latest active assignment effective on or before the current Manila date is marked Current; future assignments are not selected early.

## Evidence and outstanding acceptance

- Requirements cross-checked against GitHub issue #120, Student Guide §3.5, and local S3-DEV-01 through S3-DEV-08 screen/authorization contracts.
- This is an editable local HTML handoff, not a Figma file. The Team Starter file cap and Figma MCP call limit prevented creation/editing of a Figma artifact; no upgrade or plan change was made.
- Elish must review the design and decide the approved Figma path. This branch is published for that owner review.
