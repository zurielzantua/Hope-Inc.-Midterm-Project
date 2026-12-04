# S4-UIX-02 — Payment and balance wireframes

Issue: [#100 — Wireframes: payment and balance screens](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/100)

## Artifact

PNG wireframe: [s4-uix-02-payment-balance-wireframes.png](s4-uix-02-payment-balance-wireframes.png) (1800 × 2400). It shows the Sales-list entry point, a manager-only Payments screen, the balance formula, receipt history, and inactive/unpriced/unauthorized states. The HTML source remains alongside it for revision.

Figma: [HOPE ERP shared design file](https://www.figma.com/design/bPy58K38J2a2SS33RpSpa9/HOPE-ERP-%E2%80%94-S2-UIX-04-States), page **S4-UIX-02 Payment Wireframes**. The PNG is placed as an image node on that page.

The design follows the HOPE ERP palette and typography in `app/globals.css`. It aligns with the existing local S4-DEV-03 form and route: OR No., Payment Date, Amount, a read-only linked Transaction No., receipt history, and balance summary.

## Requirements and authorization

- Student Guide §4.2 specifies a Payment screen with OR No., date, amount, linked Sale, and `balance = total − payments`.
- User-approved access decision: only Admin/Superadmin may view or record Payments until explicit Payment rights exist.
- Inactive Sales retain visible receipt history but cannot accept new Payments.
- A Sale without an eligible total cannot accept a Payment.
- Inactive receipts do not contribute to the remaining balance; managers see Status and Stamp.

## Evidence and outstanding acceptance

- Requirements cross-checked against GitHub issue #100, Student Guide §4.2, and S4-DEV-03’s local implementation branch.
- The PNG and shared-file page were verified in a fresh Figma browser tab. The shared file is at the Team Starter three-page limit; UIX-03 and UIX-04 PNGs share that page as separately named image layers.
- This branch is published for Elish's owner review. Design acceptance and any Figma-specific sign-off remain outstanding; the PNG is a design artifact, not a built-screen usability test.
