# S3-UIX-05 — HR Usability Review

## Authenticated follow-up — 2026-12-08

The local production build opens Human Resources on Employees and provides Employees, Jobs and Departments navigation. Managers now have Active / Inactive / All tabs instead of the selects identified below. Live search keeps the result in the current module. Inactive records offer Restore rather than Edit.

At a 390 px viewport the Employees table stayed in its scrollable container and the document did not overflow. The remaining usability concern is finding trailing actions on wide tables; review the action column with touch and keyboard input before formal sign-off. This follow-up supersedes the earlier source-only status below.

**Reviewed:** 2026-12-07

**Issue:** [#108 — Usability review of built screens](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/108)
**Status:** Source-review draft; authenticated screen review and UI/UX owner sign-off remain pending.

## Scope and method

Reviewed the S3 HR implementation in the local validation candidate at `98406691c03d86d182cac3685f59c8abc9e66c2a`, covering Department and Job lists/forms, Employee list/forms/profile, and Job History. Compared the routes and responsive/accessibility patterns with the [S3-UIX-04 HR handoff](s3-uix-04-hr-hifi-handoff.md) and its illustrative screens.

The candidate's public sign-in page rendered in Orca's browser. Direct navigation to `/erp/modules/human-resources` redirected to `/` because no local Supabase configuration or authenticated test session was available. No credentials were entered, and no Production or hosted account was used. Therefore, this is a source-and-handoff review, not an authenticated visual or interaction test.

## Findings and follow-up

| Finding | Severity / status | Evidence and recommendation |
|---|---|---|
| The Employee list and Job History timeline are information-dense on phones. The implementation uses horizontally scrollable tables with a 48rem minimum width; the Employee list can show several role-dependent columns, and the key Employee/Effective Date columns are not pinned while scrolling. | Low — authenticated mobile review required | `app/erp/modules/human-resources/employees/page.tsx`; `app/erp/modules/human-resources/employee-history-timeline.tsx`. At 390px, verify users can keep each row associated with its Employee or effective date and discover the trailing actions. Consider a compact/card layout or a pinned identifier only if the real workflow confirms the need. |
| Department and Job record-status filters are presented as labelled selects in the search form, while the S3-UIX-04 handoff depicts Active/Inactive/All tabs. | Low — design consistency decision | `app/erp/modules/human-resources/page.tsx`; `app/erp/modules/human-resources/jobs/page.tsx`; `s3-uix-04-hr-hifi-handoff.html`. The select is compact and accessible by label; ask the UI/UX owner whether the handoff should be updated to match the built control or the screens should align to the handoff. No code change is proposed from source review alone. |
| Employment status and record status are separately named and filtered, and the Employee list explains when Current Job/Department is hidden. The profile also provides a dedicated restricted-history state. | Positive — confirmed in source | `app/erp/modules/human-resources/employees/page.tsx`; `app/erp/modules/human-resources/employees/[empNo]/profile/page.tsx`. Keep this distinction and the explanatory copy during any visual changes. The actual role-specific display was not exercised. |
| Search, Clear, empty-result and unavailable states are present across the reviewed list routes; forms use labelled fields and the shared focus-visible treatment. | Positive — source-confirmed only | Department, Job and Employee route/form components. Verify focus order, validation recovery and table scrolling with an authenticated user and manager session before acceptance. |

## Acceptance limits

No application code was changed for this review. The local candidate is not deployed; the HR screens, role-dependent states, narrow-screen behavior, form submissions and Supabase requests were not verified in an authenticated browser. The handoff's sample records are illustrative, not test evidence. Follow-up requires an approved isolated target and authorized role accounts, then separate Tester execution and UI/UX owner review. This report does not claim human acceptance or issue completion.
