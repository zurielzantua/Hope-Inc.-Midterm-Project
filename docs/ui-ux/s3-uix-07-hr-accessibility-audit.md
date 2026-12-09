# S3-UIX-07 — Human Resources accessibility audit

Reviewed 2026-12-09 against WCAG 2.2 AA on the Employees, Jobs, Departments, Job History and
employee profile screens.

| # | Check | Result | Notes |
| --- | --- | --- | --- |
| 1 | Employee list table has a caption and column headers | Passes | `sr-only` caption and 10 `scope="col"` headers |
| 2 | Form field boundaries on the Employee, Job, Department and Job History forms | Failed at 1.29:1, passes at 3.34:1 after S3-UIX-06 | Empty fields were hard to see |
| 3 | Field labels (`.field-label`, `text-muted`) | 4.83:1 before, 5.33:1 after S2-UIX-06 | Passes either way on white |
| 4 | Date-order errors (separation before hire, birth after hire) | Passes | Shown in a `role="alert"` message with the guide wording |
| 5 | Employment status vs record status | Passes | Separated and Deleted are separate text labels, not colors |
| 6 | Salary visibility | Passes | Salary and job history are omitted, not just hidden, without View Job History |
| 7 | Job History timeline order | Passes | Newest first, current position first (covered by S3-TST-09) |
| 8 | Section tabs (Employees / Jobs / Departments) | Passes | Links with a current-page state |

## Recommendations

1. Mark the field that caused a date-order error with `aria-invalid="true"` and point
   `aria-describedby` at the message, so a screen reader announces which date is wrong.
2. Keep Birth Date out of User views; the list already follows guide section 3.5.
