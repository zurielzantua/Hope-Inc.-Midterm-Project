# HOPE ERP — Design System

Single source of truth for the HOPE ERP interface. Tokens live in `app/globals.css` (RGB channels) and `tailwind.config.ts`; shared components live in `app/ui/`. How module pages use them: `docs/ui-ux/redesign/component-guide.md`.

## 1. Brand identity

- **Product:** an internal ERP for Hope, Inc. staff (Customers, Products, HR, Sales, Reports, Administration). Users work in it all day; it must feel calm, precise and trustworthy.
- **Style:** Minimalism & Swiss Style, light mode, dense dashboard layout (density 8/10, motion 2/10, variance 3/10). Recommended for "enterprise apps, dashboards, professional tools"; accessibility needs: 4.5:1 text, keyboard, visible focus, reduced motion.
- **Personality:** deep navy navigation, white work surfaces, one blue for action, colour used only for meaning (status, feedback).
- **Name:** "HOPE ERP" in the shell; "Hope, Inc." in prose. Currency is `$` (unchanged).
- **Not allowed in the app:** gradients, glassmorphism, glows/neon, decorative grids, oversized heroes, fake metrics, emoji icons, serif display headings, piles of cards and badges.

## 2. Colour tokens

Semantic names first; legacy names stay as aliases so older classes keep working (`navy→nav`, `teal→primary`, `bronze→nav-focus`, `cloud→canvas`, `ink→text`, `muted→text-muted`, `line→border`, `error→danger`). New code uses the semantic names.

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| nav | #14243B | `bg-nav` | Sidebar, mobile drawer |
| nav-active | #24395A | `bg-nav-active` | Active / hover nav item |
| nav-text-muted | #A9B6C8 | `text-nav-muted` | Group labels, secondary text on nav |
| nav-focus | #8FB3F5 | `ring-nav-focus` | Focus ring + active marker on nav |
| primary | #2455AD | `bg-primary`, `text-primary` | Primary actions, links, focus ring |
| primary-hover | #1C4590 | `hover:bg-primary-hover` | Hover/pressed primary |
| primary-tint | #EAF0FA | `bg-primary-tint` | Info notice, tertiary hover, selected tab |
| canvas | #F5F7FA | `bg-canvas` | Page background |
| surface | #FFFFFF | `bg-surface` | Panels, tables, inputs |
| subtle | #F1F4F8 | `bg-subtle` | Table header, toolbar, read-only inputs |
| inactive | #EEF1F5 | `bg-inactive` | Inactive (soft-deleted) table rows |
| text | #172B44 | `text-ink` | Body text, headings |
| text-muted | #5B6B80 | `text-muted` | Hints, metadata, secondary text |
| border | #DCE2E9 | `border-line` | Dividers, panel/table borders (decorative) |
| border-strong | #7A8799 | `border-line-strong` | Input/secondary-button boundaries |
| success / tint | #166534 / #E8F4EC | `text-success`, `bg-success-tint` | Active, Paid, saved |
| warning / tint | #92400E / #FBF1E2 | `text-warning`, `bg-warning-tint` | Pending, Overpaid, caution |
| danger / hover / tint | #B91C1C / #991B1B / #FCEBEB | `bg-danger`, `text-danger`, `bg-danger-tint` | Delete, Blocked, errors |
| neutral | #475569 | `text-neutral` | Inactive / Separated badges |

The brief's muted grey `#64748B` measured **4.43:1 on the canvas** (fails AA), so text-muted was darkened to `#5B6B80`.

### Measured contrast (WCAG 2.x relative luminance)

| Foreground | Background | Ratio | Requirement | Result |
|---|---|---|---|---|
| text #172B44 | surface #FFFFFF | 14.33 | 4.5 | Pass |
| text #172B44 | canvas #F5F7FA | 13.35 | 4.5 | Pass |
| text #172B44 | inactive row #EEF1F5 | 12.65 | 4.5 | Pass |
| text #172B44 | subtle #F1F4F8 | 12.99 | 4.5 | Pass |
| text-muted #5B6B80 | surface | 5.44 | 4.5 | Pass |
| text-muted #5B6B80 | canvas | 5.07 | 4.5 | Pass |
| text-muted #5B6B80 | inactive row | 4.80 | 4.5 | Pass |
| text-muted #5B6B80 | subtle (table header) | 4.93 | 4.5 | Pass |
| text-muted #5B6B80 | primary-tint | 4.75 | 4.5 | Pass |
| white | primary #2455AD | 7.05 | 4.5 | Pass |
| white | primary-hover #1C4590 | 9.12 | 4.5 | Pass |
| primary #2455AD (links) | surface / canvas | 7.05 / 6.57 | 4.5 | Pass |
| primary #2455AD | inactive row / primary-tint | 6.22 / 6.16 | 4.5 | Pass |
| white | danger #B91C1C | 6.47 | 4.5 | Pass |
| white | danger-hover #991B1B | 8.31 | 4.5 | Pass |
| danger #B91C1C | surface / canvas | 6.47 / 6.03 | 4.5 | Pass |
| success #166534 | success-tint | 6.31 | 4.5 | Pass |
| warning #92400E | warning-tint | 6.34 | 4.5 | Pass |
| danger #B91C1C | danger-tint | 5.61 | 4.5 | Pass |
| neutral #475569 (Inactive badge, white pill with outline) | surface #FFFFFF | 7.58 | 4.5 | Pass |
| white | nav #14243B | 15.61 | 4.5 | Pass |
| white | nav-active #24395A | 11.62 | 4.5 | Pass |
| nav-text-muted #A9B6C8 | nav / nav-active | 7.59 / 5.65 | 4.5 | Pass |
| nav-focus #8FB3F5 (ring) | nav / nav-active | 7.38 / 5.50 | 3.0 (UI) | Pass |
| primary #2455AD (focus ring) | surface / canvas | 7.05 / 6.57 | 3.0 (UI) | Pass |
| border-strong #7A8799 (inputs) | surface / canvas / subtle | 3.65 / 3.40 / 3.31 | 3.0 (UI) | Pass |
| border #DCE2E9 | surface | 1.30 | decorative only | n/a — never the only boundary of a control |
| inactive #EEF1F5 | surface | 1.13 | decorative only | n/a — inactive rows also carry an "Inactive" text badge |

## 3. Typography

- **Family:** IBM Plex Sans via `next/font/google` in `app/layout.tsx` (self-hosted at build, exposed as `--font-sans`; fallback `Segoe UI, system-ui, sans-serif`). `font-display` maps to the same family — no serif in the app.
- **Scale:** page title 24px/32 semibold (`text-title` or `text-2xl font-semibold`) · section 16–18px semibold · body 14px/20 · table 13–14px · metadata/labels 12px/16.
- **Numbers:** money, quantities, counts and dates in tables use `tabular-nums` (`.tabular` or the `Td numeric` prop) and are right-aligned; format with `app/ui/format.ts`.
- Sentence case for headings and buttons; uppercase only for 12px group labels with `tracking-wide`.

## 4. Spacing, grid, radius, elevation

- 4px grid. Common steps: 4 · 8 · 12 · 16 · 24 · 32. Dense layout: panel padding 16–24px, table cell `px-3 py-2` (≈40px rows), form field gap 16px.
- Shell: 240px sidebar from `lg` (1024px); content max width 1440px with 16/24/32px gutters (mobile/tablet/desktop).
- Radius: 6px controls (`rounded-control`), 8px panels (`rounded-panel`). Badges are `rounded-full`.
- Elevation: one level (`shadow-panel`, a 1–3px soft shadow) for panels; `shadow-overlay` only for dialogs and the mobile drawer. Borders are 1px.

## 5. Iconography

- Phosphor (`@phosphor-icons/react`), **regular** weight, sizes **16** (inline, buttons, table actions) and **20** (navigation, page headers). Import from `@phosphor-icons/react/dist/ssr` in server components, `@phosphor-icons/react` in client components.
- Icons beside visible text are decorative: `aria-hidden="true"`. Icon-only buttons need `aria-label` and `title`. Expose state (`aria-expanded`, `aria-pressed`) on toggle buttons.
- One family, one weight per surface; never emoji or text glyphs (×) as structural icons.
- Navigation set: Overview `SquaresFour`, Customers `Users`, Products `Package`, Human Resources `IdentificationBadge` (Employees `User`, Jobs `Briefcase`, Departments `Buildings`), Sales `Receipt`, Reports `ChartBar`, User Management `UserGear`, Audit Log `ClockCounterClockwise`, System Settings `GearSix`, Sign out `SignOut`, menu `List`, close `X`.

## 6. Buttons

| Variant | Class / component | Use |
|---|---|---|
| Primary | `button-primary` / `<Button>` | The single main action of a view (Add Customer, Save). |
| Secondary | `button-secondary` / `variant="secondary"` | Cancel, Print, alternative actions. |
| Tertiary | `button-tertiary` / `variant="tertiary"` | Low-emphasis toolbar actions. |
| Danger | `button-danger` / `variant="danger"` | Confirm Delete / Block inside a ConfirmDialog. |
| Link | `button-link` / `variant="link"` | Row actions (Edit, Delete, Restore, History) — compact, always visible. |

Height 40px (`min-h-10`) for standard buttons; row-action links are ≥24px tall (WCAG 2.2 target size). Pending state: `disabled` + "Saving…"/"Signing out…" label, `aria-busy`. Do not put two primary buttons in one view.

## 7. Inputs and forms

- Label above the field (14px medium), optional hint below in 12px muted, error below in danger with an icon. Use `<FormField>` so the input gets `aria-describedby` (hint + error) and `aria-invalid`.
- Required fields marked with `*` and explained once at the top of the form.
- Inputs 40px high, 1px `border-line-strong` (3.65:1), focus = primary border + 2px ring.
- Server errors: one `role="alert"` `Notice` above the actions; failed submit moves focus to the error summary. Inline errors stay next to their fields.
- Actions right-aligned in `<FormActions>`: Cancel (secondary) then Save (primary, shows "Saving…").

## 8. Data tables

- Wrapper `<Table>`: bordered panel with an `overflow-x-auto` region (`role="region"`, `aria-label`, `tabIndex=0`) and edge shadows as scroll affordance; `<caption>` (sr-only) or `aria-label` on the table.
- Header: `bg-subtle`, 12px semibold muted, column names as the guide writes them. `THead sticky` keeps the header visible when the table region itself scrolls vertically (give the region a max height); it does not stick to the page scroll.
- Rows ≈40px, 13–14px text, 1px dividers, subtle hover (`hover:bg-subtle/60`).
- Text left-aligned; numbers, money, quantities right-aligned with tabular numerals (`<Th numeric>`, `<Td numeric>`).
- Status column shows a `<StatusBadge>` (text + tint, never colour alone). Stamp column in muted 12px.
- **Inactive rows:** `bg-inactive` + "Inactive" badge; text stays full contrast (no opacity). Inactive rows offer Restore instead of Edit/Delete (managers only).
- **Actions:** one "Actions" column, compact link buttons (`<RowActions>`), always visible (no hover-only actions).
- Empty data vs. no search results use `<EmptyState>` with a next step.

## 9. Navigation (app shell)

- Persistent 240px deep-navy sidebar from 1024px: HOPE ERP brand, **Workspace** group (Overview, Customers, Products, Human Resources → Employees/Jobs/Departments, Sales, Reports) and **Administration** group (User Management, Audit Log, System Settings). Items come only from the modules/role the server already passes; unauthorized items are never rendered.
- Active item: `aria-current="page"`, nav-active background, white semibold text and a 3px nav-focus marker (not colour alone).
- Header bar: page context (section name), signed-in name · email, role badge, Sign out.
- Below 1024px: header menu button (`aria-expanded`, `aria-controls`) opens the same sidebar as a drawer with focus trap, Escape to close, backdrop click to close, focus returned to the button.
- Skip link "Skip to main content" is the first focusable element; `<main id="main-content">`.
- Breadcrumbs (`<Breadcrumbs>` inside `<PageHeader>`) on nested pages (Add/Edit, History, Details); the last crumb has `aria-current="page"`.

## 10. Dialogs

- `<ConfirmDialog>` (native `<dialog>` with `showModal`): `role="alertdialog"` for destructive confirmations, labelled by its title and described by its message; focus starts on the least destructive button (Cancel), Tab is trapped by the browser's modal behaviour, Escape cancels, focus returns to the trigger.
- Use only for consequential actions: Delete, Restore, Block, discarding unsaved work. Wording states the consequence ("Mark this customer as inactive? It can be restored later by an Admin.").

## 11. Status badges

`<StatusBadge status="…">` — 12px semibold, rounded-full, tint background + dark text + 6px dot (neutral badges are white with a thin outline so they stay visible on shaded inactive rows). The text label always carries the meaning.

| Status | Tone |
|---|---|
| Active, Paid, Approved, Restored | success |
| Pending, Overpaid, Partially paid, Draft | warning |
| Blocked, Deleted, Failed, Overdue | danger |
| Inactive, Closed | neutral |
| Admin / role labels, informational | info (primary-tint) |

HR uses a distinct, square employment marker for Employed or Separated. Separation is an employment fact; it does not alter the record lifecycle. Reports keep the guide's order while labelling each report by business purpose.

## 12. Interaction states

- Hover: background tint change only (no movement, no glow). Transition 120–180ms on colour.
- Focus: `focus-visible` 2px ring in primary with 2px offset (nav uses nav-focus); a global `:focus-visible` outline covers any element without its own ring.
- Active/selected: tint + weight + `aria-current`/`aria-selected`.
- Disabled: native `disabled`, 55% opacity, `cursor-not-allowed`.
- Loading: `aria-busy`, "Saving…" text, `role="status"` live region for list updates.

## 13. Responsive rules

- Test widths 360, 390, 768, 1024, 1280, 1440, 1920. No page-level horizontal scroll; wide tables scroll inside their region.
- Sidebar → drawer below `lg`. Page header actions wrap under the title on small screens. Form grids collapse to one column below `sm`.
- Touch targets ≥24×24px everywhere; primary controls ≥40px on mobile.

## 14. Accessibility requirements (WCAG 2.2 AA)

Contrast per §2; keyboard reachability and visible focus on every control; skip link; landmarks (`nav` with labels, `main`, `header`); one `h1` per page; form labels + `aria-describedby`; errors announced with `role="alert"`, success with `role="status"`; status never by colour alone; decorative icons hidden; dialogs/drawer trap focus and return it; respect `prefers-reduced-motion`; `lang="en"`.

## 15. Motion

Subtle only: colour/opacity transitions 120–180ms, drawer slide 180ms. `prefers-reduced-motion: reduce` disables transitions and animations globally (`globals.css`). No looping or decorative animation in the app.

## 16. Print

Report pages print with `print:hidden` on sidebar, header bar, skip link, toolbars, buttons and tabs; `.print-report` styles tables (repeated header rows, rows unbroken, grey header). Table scroll regions expand in print. Keep "Print" and "Save as PDF" buttons.

## 17. Do / Don't

| Do | Don't |
|---|---|
| Use semantic tokens (`bg-primary`, `text-muted`, `bg-inactive`) | Hard-code hex values or reintroduce teal/neon glows |
| One primary button per view | Several competing filled buttons |
| Status as text badge + tint | Colour-only status, opacity-faded rows |
| Right-align numbers with tabular numerals | Centre or left-align money columns |
| Keep row actions visible as compact links | Hover-only icon actions |
| Explain empty states and offer the next step | Blank tables or a bare "0 results" |
| Confirm Delete/Restore/Block with ConfirmDialog | `window.confirm` or confirmations for harmless actions |
| Render only what the server already authorised | Hide forbidden data client-side after fetching it |
| `aria-hidden` on icons next to text; label icon-only buttons | Emoji or "×" glyphs as icons |
| Phosphor regular, 16/20px | Mixed icon families or weights |

## 18. Guidance applied

UX guideline lookups made for this system and the rules taken from them:

- `--design-system "enterprise ERP dashboard data-dense admin" --variance 3 --motion 2 --density 8` → Minimalism & Swiss Style; "subtle hover (200–250ms), sharp shadows if any, clear type hierarchy"; contrast 4.5:1, focus states, reduced motion, test 375/768/1024/1440. Its palette suggestion was not adopted (brief colours kept); its Fira font suggestion replaced by the brief's IBM Plex Sans.
- `ux: data table` / `horizontal scroll table mobile` → "overflow-x-auto wrapper"; "ensure content fits viewport width" (no page-level horizontal scroll).
- `ux: form error summary validation` → focusable error summary at the top of the form, focus it after failed submit, keep inline errors; errors via `role="alert"`.
- `ux: inline field error aria-describedby` → specific error below the input referenced with `aria-describedby`.
- `ux: sidebar navigation active state` → highlight active nav item (we add weight + marker + `aria-current`).
- `ux: focus visible ring keyboard` / `mobile drawer menu focus trap` → visible focus ring on every control including modal controls; 2px outline with offset.
- `ux: modal dialog keyboard focus escape`, `react: dialog focus trap` → focus trap in modals, return focus on close; focus not obscured by sticky UI.
- `ux: confirmation dialog destructive action` → confirm before delete; brief success message after.
- `ux: color not only indicator status` → text/icons in addition to colour.
- `ux: empty state no results` → helpful message + action; "No results" with a suggestion, not a bare "0 results".
- `ux: reduced motion animation` → honour `prefers-reduced-motion`; animate 1–2 elements max.
- `ux: touch target size` → web uses WCAG 2.2 Target Size 24 CSS px.
- `ux: loading button disabled submit` → loading then success/error state.
- `ux: skip link bypass blocks` → "Skip to main content" link.
- `ux: badge chip label wraps` → badges `whitespace-nowrap`, never wrap to two lines.
- `ux: contrast text ratio` → darker text on light backgrounds (muted grey darkened).
- `icons: decorative icon aria hidden` / `icon button accessible label` → Phosphor primary; `aria-hidden` when beside text; accessible name for icon controls.
- `nextjs: font loading next/font` → `next/font/google`, applied once in the root layout.
- `html-tailwind: table overflow responsive` → truncate/line-clamp long text rather than break layout.
