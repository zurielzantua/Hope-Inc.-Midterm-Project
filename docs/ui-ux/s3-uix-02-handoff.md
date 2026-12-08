# S3-UIX-02 — Employee and profile wireframes

Issue: [#128 — Wireframes: employee and profile screens](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/128)

## Artifact

Open `s3-uix-02-employee-profile-wireframes.html` in a browser. It covers Admin/User Employee-list variants, Add/Edit Employee forms, and an individual Employee profile with a restricted Job History state.

## Privacy and behavior represented

- Birth Date appears only in Admin/Superadmin views, following the operator-approved decision; User payloads omit it.
- Salary, current Job/Department and Job History are shown only with HR `view_job_history` authorization. The unauthorized state omits data server-side.
- Admin/Superadmin see inactive records and Status/Stamp. Users see active records only and no Status/Stamp.
- Employment status (Employed/Separated) is separate from soft-delete status; separation date is optional and cannot precede Hire Date.
- Employee No. is immutable during edit; Add/Edit/Delete actions remain per-right.

## Evidence and outstanding acceptance

- Criteria cross-checked against GitHub issue #128, Student Guide §3.5 and current local S3-DEV-03/04/07/08 HR screens.
- This is a local editable HTML wireframe, not a Figma file. Figma file creation/editing remains unavailable in this session due the Team Starter file cap and MCP call limit; no upgrade or plan change was made.
- Elish must review and decide the approved Figma handoff path. This branch is published for that owner review.
