# S3-UIX-03 — Job History timeline design

Issue: [#124 — Job timeline component design](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/124)

## Artifact

Open `s3-uix-03-job-history-timeline-wireframes.html` in a browser. It shows the authorized timeline, current-position summary, User/manager access variants, future and inactive rows, and Add History interaction.

## Contract represented

- Rows are chronological by effective date; the latest active entry effective on or before Manila today is marked Current. Future assignments are Upcoming until effective.
- The timeline/current-position query and Salary require HR `view_job_history`; direct requests and serialized payloads must enforce the same gate.
- A User with View Job History sees active rows and no Status/Stamp. Admin/Superadmin may see inactive history and Status/Stamp only after the same View Job History right is granted.
- Add, Edit and Delete remain separate rights. Restore is manager-only and requires active Employee/Job/Department parents.
- Employee/effective-date uniqueness is represented as a validation error state.

## Evidence and outstanding acceptance

- Criteria cross-checked against GitHub issue #124, Student Guide Figures 16–17, and the local S3-DEV-06/07/08 timeline and authorization implementation.
- This is a local editable HTML wireframe, not a Figma file. Figma file creation/editing remains unavailable in this session due the Team Starter file cap and MCP call limit; no upgrade or plan change was made.
- Elish must review and choose the approved Figma handoff path. This branch is published for that owner review.
