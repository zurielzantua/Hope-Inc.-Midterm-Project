# HOPE ERP — Design System

Single source of truth for the HOPE ERP interface. Tokens live in `app/globals.css` (RGB channels) and `tailwind.config.ts`; shared components live in `app/ui/`. How module pages use them: `docs/ui-ux/redesign/component-guide.md`.

## 1. Brand identity

- **Product:** an internal ERP for Hope, Inc. staff (Customers, Products, HR, Sales, Reports, Administration). Users work in it all day; it must feel calm, precise and trustworthy.
- **Visual direction:** the HOPE landing page sets the identity for the whole product: deep navy backdrop with soft teal and bronze light and a faint 48px grid, dark teal-edged panels, teal actions, bronze eyebrow labels and serif headings. Work screens keep dense, quiet layouts on top of that identity: compact tables, consistent button sizes and one primary action per view.
- **Name:** "Hope, Inc." with an "ERP System" label in the shell. Currency is `$` (unchanged).
- **Landing page:** restored as designed by the team, including its illustrative headline figures. Those figures are not measured data.
- **Not allowed in work screens:** glow on data, decorative charts, invented metrics, emoji icons, competing filled buttons.

## 2. Colour tokens

Teal and red each have two shades: a light shade for text, links and focus rings on dark surfaces (`text-primary`, `text-danger`), and a darker fill behind white text (`bg-primary-fill`, `bg-danger-fill`). Legacy aliases still work (`navy→nav`, `teal→primary-fill`, `bronze→nav-focus`, `cloud→canvas`, `ink→text`, `muted→text-muted`, `line→border`, `error→danger`).

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| nav | #081A22 | `bg-nav` | Sidebar, mobile drawer |
| nav-active | #12333F | `bg-nav-active` | Active / hover nav item |
| nav-text-muted | #A3B8C0 | `text-nav-muted` | Secondary text on nav |
| nav-focus (bronze) | #C28C58 | `text-bronze`, `ring-nav-focus` | Eyebrow labels, active nav marker, focus on nav |
| primary | #5CC6CE | `text-primary` | Links, accent text, focus ring |
| primary-fill / hover | #0B6E75 / #0A5F65 | `bg-primary-fill` | Primary buttons (white text) |
| primary-tint | #11383F | `bg-primary-tint` | Info notice, selected tab |
| canvas | #163341 | `.app-backdrop` | Page backdrop (with gradient + grid) |
| surface | #0D2630 | `bg-surface` | Panels, tables, inputs |
| subtle | #11303B | `bg-subtle` | Table header, toolbars |
| inactive | #0A1E26 | `bg-inactive` | Inactive (soft-deleted) rows |
| text | #EAF1F3 | `text-ink` | Body text, headings |
| text-muted | #A3B8C0 | `text-muted` | Hints, metadata |
| border / border-strong | #24434E / #5F808B | `border-line`, `border-line-strong` | Dividers / control boundaries |
| success / tint | #6FD3A0 / #0F3A2C | `text-success`, `bg-success-tint` | Active, Paid |
| warning / tint | #E8B66E / #3A2C14 | `text-warning`, `bg-warning-tint` | Pending, Overpaid |
| danger / fill / hover / tint | #F29B9B / #B43F49 / #9C3640 / #3E1C22 | `text-danger`, `bg-danger-fill`, `bg-danger-tint` | Delete, Blocked, errors |
| neutral | #B7C6CC | `text-neutral` | Inactive badges |

Print switches these tokens back to black on white (`@media print` in `globals.css`).

### Measured contrast (WCAG 2.x relative luminance)

| Foreground | Background | Ratio | Requirement |
|---|---|---|---|
| text #EAF1F3 | surface / canvas / subtle / inactive | 13.74 / 11.60 / 12.17 / 14.98 | 4.5 |
| text-muted #A3B8C0 | surface / canvas / subtle / inactive / primary-tint | 7.61 / 6.42 / 6.74 / 8.29 / 6.12 | 4.5 |
| primary #5CC6CE | surface / canvas / subtle / inactive / primary-tint | 7.80 / 6.58 / 6.90 / 8.50 / 6.27 | 4.5 |
| white | primary-fill / primary-hover | 6.00 / 7.40 | 4.5 |
| white | danger-fill / danger-hover | 5.60 / 6.96 | 4.5 |
| danger #F29B9B | surface / canvas | 7.43 / 6.27 | 4.5 |
| success / warning / danger | their tints | 6.92 / 7.32 / 7.13 | 4.5 |
| neutral #B7C6CC | surface / inactive | 8.95 / 9.75 | 4.5 |
| white / nav-text-muted | nav | 17.78 / 8.61 | 4.5 |
| nav-text-muted | nav-active | 6.48 | 4.5 |
| bronze #C28C58 | nav / nav-active / canvas / surface | 6.08 / 4.57 / 4.54 / 5.37 | 4.5 |
| border-strong #5F808B | surface / canvas / subtle | 3.70 / 3.12 / 3.28 | 3.0 (UI) |

## 3. Typography

- **Interface scale:** the root font size is 112.5% (18px), and every size is in rem, so text, spacing, controls and the sidebar grow together. Sizes below are at a 16px root.
- **Headings:** Georgia serif (`h1`–`h3`, `font-display`), as on the landing page. Page title 24px, section 16–18px.
- **Body and data:** IBM Plex Sans via `next/font/google` in `app/layout.tsx`; body 14px, table 13–14px, metadata 12px.
- **Eyebrow labels:** monospace, uppercase, 0.14em tracking, bronze (sidebar groups and small section labels).
- **Numbers:** money, quantities and dates in tables use `tabular-nums` and are right-aligned; format with `app/ui/format.ts`.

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
| Use semantic tokens (`bg-primary-fill`, `text-primary`, `text-muted`) | Hard-code hex values; use the light `primary` shade behind white text |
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

- `--design-system "enterprise ERP dashboard data-dense admin" --variance 3 --motion 2 --density 8` → Minimalism & Swiss Style (palette later replaced by the landing-page identity, §1); "subtle hover (200–250ms), sharp shadows if any, clear type hierarchy"; contrast 4.5:1, focus states, reduced motion, test 375/768/1024/1440. Its palette suggestion was not adopted (brief colours kept); its Fira font suggestion replaced by the brief's IBM Plex Sans.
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
