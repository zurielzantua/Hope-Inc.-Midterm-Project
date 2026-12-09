/** Money as the prototype shows it: "$1,234.50". Null (unpriced) stays null for the caller to label. */
export function formatSalesAmount(value: string | number | null) {
  if (value === null) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

/** Today's date in Manila (YYYY-MM-DD), used as the New Sale default Sales Date. */
export function salesDateToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
