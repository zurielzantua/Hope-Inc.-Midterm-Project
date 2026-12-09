# S4-TST-04 — Register-to-report local end-to-end run

Issue: [#81](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/81).
Run: 2026-12-09 against the local ERP, seed database and local mail inbox.
Requests used the app's real HTTP routes, sessions and database.

| Step | Expected result | Actual |
| --- | --- | --- |
| Register a synthetic User. | Pending account is created. | POST returned 201 and account appeared in Superadmin User Management. |
| Approve account and assign Sales + Top Sales rights. | Approval and limited rights save. | Both PATCHes returned 200. |
| Send first-password invitation, retrieve it from the local inbox, verify token, and set password. | Mail is captured and only a verified setup session can complete. | 202 when sent; delivered message found; verification and completion returned 200. |
| Sign in; request reports with and without a right. | Top Sales allowed; Top Customers denied. | Login 200; reports returned 200 and 403 respectively. |
| As the User, create a sale for a seeded customer/person and add two products. | Both line items persist and use their date prices. | Sale and both adds returned 201; reload returned both lines. |
| Open Payments as User, then record a partial payment as Admin. | User denied; Admin records receipt and sees correct balance. | User 403; Admin POST 201. Reload returned 2,407.71 total, 100.00 paid, 2,307.71 balance. Independent database balance checks passed. |

The test sale, its lines, and its receipt were soft-deleted and the synthetic
User was blocked after execution. A local delivered message is not proof of a
hosted SMTP delivery; obtain that evidence on the submitted deployment.
