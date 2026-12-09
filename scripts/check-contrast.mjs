// S3-UIX-08: check the design tokens in app/globals.css against WCAG 2.2 AA contrast.
// Usage: node scripts/check-contrast.mjs [path-to-globals.css]
// Text pairs need 4.5:1; component boundaries such as form field borders need 3:1 (WCAG 1.4.11).
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'app/globals.css';
const css = readFileSync(file, 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/--color-([a-z-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)]
  .map(([, name, r, g, b]) => [name, [Number(r), Number(g), Number(b)]]));
tokens.white = [255, 255, 255];

const channel = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const tint = (color, alpha, base) => color.map((c, i) => Math.round(c * alpha + base[i] * (1 - alpha)));

// Pairings used on the ERP screens: [foreground, background, minimum, where it appears].
const pairs = [
  ['ink', 'surface', 4.5, 'body text on cards'],
  ['ink', 'cloud', 4.5, 'body text on the page background'],
  ['muted', 'surface', 4.5, 'secondary text and field labels'],
  ['muted', 'cloud', 4.5, 'table headers and deleted rows'],
  ['teal', 'surface', 4.5, 'links and row actions'],
  ['teal', 'cloud', 4.5, 'links on the page background'],
  ['white', 'navy', 4.5, 'sidebar and page header'],
  ['white', 'teal', 4.5, 'primary buttons'],
  ['error', 'surface', 4.5, 'error messages'],
  ['success', 'surface', 4.5, 'success messages'],
  ['warning', 'surface', 4.5, 'Approve action'],
  ['warning', 'warning/10', 4.5, 'Pending status badge'],
  ['field-border', 'surface', 3, 'form field border (non-text)'],
];

let failures = 0;
for (const [fg, bg, min, where] of pairs) {
  const background = bg.endsWith('/10') ? tint(tokens[bg.slice(0, -3)], 0.1, tokens.surface) : tokens[bg];
  if (!tokens[fg] || !background) {
    console.log(`SKIP ${fg} on ${bg}: token not defined in ${file}`);
    continue;
  }
  const value = ratio(tokens[fg], background);
  const ok = value >= min;
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${value.toFixed(2)}:1 (needs ${min}:1) ${fg} on ${bg}, ${where}`);
}
console.log(failures ? `${failures} pairing(s) below WCAG 2.2 AA.` : 'All checked pairings meet WCAG 2.2 AA.');
process.exit(failures ? 1 : 0);
