# S3-UIX-01 — Department and Job wireframes

Issue: [#131 — Wireframes: department and job screens](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/131)

## Artifact

Open `s3-uix-01-department-job-wireframes.html` in a browser. It contains Admin/Superadmin and User list variants plus Department and Job Add/Edit forms.

## Contract represented

- Department fields: Department Code and Department Name; Job fields: Job Code and Description.
- Admin/Superadmin variants show Active/Inactive/All, Status and Stamp. User variants show active records only and omit Status/Stamp.
- Add/Edit/Delete actions are shown only for their corresponding HR action rights. Restore is Admin/Superadmin only.
- Codes are unique and immutable during edit; Status and Stamp are system-managed.
- A Job with active Job History cannot be deactivated; the screen shows a recoverable validation state.
- Visual tokens follow the existing HOPE ERP `Aptos` font stack and navy/teal/bronze/cloud palette.

## Evidence and outstanding acceptance

- Criteria cross-checked against GitHub issue #131, Student Guide §3.5, and the local S3-DEV-01/02 screens and rights checks.
- This is a local editable HTML wireframe, not a Figma file. Figma file creation/editing remains unavailable in this session due the Team Starter file cap and MCP call limit; no upgrade or plan change was made.
- Elish must review the draft and choose an approved Figma handoff path. This branch is published for that owner review.
