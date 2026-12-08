/**
 * Search as you type (guide Fig. 9, callout 2). Pure helpers for
 * app/erp/live-search.tsx; filtering itself stays on the server, so a User
 * still never receives inactive rows.
 */

export const LIVE_SEARCH_DELAY_MS = 300;
export const LIVE_SEARCH_MAX_LENGTH = 100;

/**
 * URL for the list after the search text changes. Keeps the other query
 * parameters (for example the Active / Inactive / All tab), drops one-off
 * notices such as "Customer added." and removes the search when it is empty.
 */
export function liveSearchHref(pathname: string, currentQuery: string, value: string, param = 'q') {
  const params = new URLSearchParams(currentQuery);
  params.delete('notice');
  const search = value.slice(0, LIVE_SEARCH_MAX_LENGTH);
  if (search.trim()) params.set(param, search);
  else params.delete(param);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** True when the typed text would give a different server search than the URL has now. */
export function liveSearchChanged(currentQuery: string, value: string, param = 'q') {
  const current = new URLSearchParams(currentQuery).get(param) ?? '';
  return current.trim() !== value.slice(0, LIVE_SEARCH_MAX_LENGTH).trim();
}
