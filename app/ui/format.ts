/**
 * Display formatting for tables and summaries. Pair with tabular numerals
 * (`<Td numeric>` or the `tabular` class) so digits line up in columns.
 * Money keeps the app's "$" format from lib/money.ts.
 */
export { formatMoney } from '@/lib/money';

const integer = new Intl.NumberFormat('en-US');
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** 1234 -> "1,234"; 1234.5 -> "1,234.5"; missing -> "—". */
export function formatNumber(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount)) return '—';
  return Number.isInteger(amount) ? integer.format(amount) : decimal.format(amount);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Calendar dates stored as YYYY-MM-DD are shown as "Dec 8, 2026" without any
 * time-zone shift. Anything else is returned unchanged; missing -> "—".
 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${month} ${Number(match[3])}, ${match[1]}` : value;
}

/** Empty text cells show an em dash, as in the prototype. */
export function orDash(value: string | null | undefined): string {
  return value && value.trim() ? value : '—';
}
