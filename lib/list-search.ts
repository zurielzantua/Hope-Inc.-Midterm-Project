/**
 * Search as you type (guide Fig. 9, callout 2: "Search — filters rows as you type").
 * The list page keeps filtering on the server; the client only rewrites the URL query.
 */
export const LIST_SEARCH_DELAY_MS = 300;
export const LIST_SEARCH_MAX_LENGTH = 100;

/**
 * Returns the list URL after the search box changes. Other filters (for example the
 * status tab) are kept, the search parameter is set or removed, and a one-off
 * `notice` banner from a previous save is dropped.
 */
export function listSearchHref(pathname: string, currentSearch: string, param: string, value: string) {
  const params = new URLSearchParams(currentSearch);
  const next = value.trim();
  if (next) params.set(param, next);
  else params.delete(param);
  params.delete('notice');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
