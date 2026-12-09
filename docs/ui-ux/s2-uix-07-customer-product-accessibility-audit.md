# S2-UIX-07 — Customer and Product accessibility audit

Reviewed 2026-12-09 against WCAG 2.2 AA on the built Customer, Product and Price History screens.
Contrast values come from `node scripts/check-contrast.mjs` (S3-UIX-08), which reads the color
tokens in `app/globals.css`.

## Findings

| # | Check | Result before | Fix | Result after |
| --- | --- | --- | --- | --- |
| 1 | Table headers and deleted rows (`text-muted` on `bg-cloud`) | 4.49:1, fails 4.5:1 | S2-UIX-06 darkens `--color-muted` | 4.96:1, passes |
| 2 | Secondary text on cards (`text-muted` on white) | 4.83:1, passes | — | 5.33:1 |
| 3 | Links and Prices / Edit / Delete actions (`text-teal`) | 6.00:1 on white, 5.57:1 on the page | — | passes |
| 4 | Error and success messages | 5.60:1 and 5.40:1 | — | passes |
| 5 | Search and form field borders | 1.29:1, fails 3:1 (WCAG 1.4.11) | S3-UIX-06 adds `--color-field-border` | 3.34:1, passes |
| 6 | Data tables expose a caption and column headers | Customer and Product tables have an `sr-only` caption and `scope="col"` headers | — | passes |
| 7 | Row actions are reachable by keyboard with a visible focus ring | `focus-visible:ring-2` on actions | — | passes |
| 8 | Buttons and inputs are at least 44 px tall | `.button-primary`, `.button-secondary`, `.form-input` use `min-h-11` | — | passes |
| 9 | Status tabs say Active / Inactive / All in text, not color alone | text labels with counts | — | passes |

## Open recommendation

- Form errors are announced with `role="alert"`, but the invalid field itself is not marked with
  `aria-invalid` or linked with `aria-describedby` (only 5 uses across the ERP). Screen-reader users
  hear the message but not which field it belongs to. Recommended for the next UI pass.

## How to re-check

```sh
node scripts/check-contrast.mjs
```
