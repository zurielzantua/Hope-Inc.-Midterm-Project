/**
 * Shared money formatter. The guide and prototype show amounts as US dollars
 * with a "$" sign and two decimals ($1,234.50). A missing value shows "—"
 * (guide 3.4: P-004 has no current price).
 */
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const amount = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(amount) ? usd.format(amount) : '—';
}
