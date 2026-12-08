/**
 * Pure helpers for the Sales list search-as-you-type box (guide Fig. 9, callout 2:
 * "Search — filters rows as you type"). Filtering itself stays server-side in
 * loadSalesList; the box only keeps the `q` (and manager `status`) URL params in sync.
 */
export const SALES_SEARCH_PATH = '/erp/modules/sales';
export const SALES_SEARCH_DEBOUNCE_MS = 300;
export const SALES_SEARCH_MAX_LENGTH = 100;

export function salesListHref(search: string, status?: string | null) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  const query = search.trim();
  if (query) params.set('q', query);
  const text = params.toString();
  return text ? `${SALES_SEARCH_PATH}?${text}` : SALES_SEARCH_PATH;
}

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
