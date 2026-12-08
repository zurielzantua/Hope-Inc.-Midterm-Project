'use client';

import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SALES_SEARCH_DEBOUNCE_MS, SALES_SEARCH_MAX_LENGTH, SALES_SEARCH_PATH, salesListHref } from '@/lib/sales-search';

/**
 * Sales search that filters as you type (guide Fig. 9, callout 2). Each pause in typing
 * replaces the URL (`?q=`, plus `status` for managers) so the server re-runs the
 * rights-checked loadSalesList query; nothing is filtered in the browser. Without
 * JavaScript the same form still submits as a plain GET.
 */
export function SalesLiveSearch({ initialSearch, status }: { initialSearch: string; status?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(initialSearch);
  const [requested, setRequested] = useState(initialSearch);
  const [urlSearch, setUrlSearch] = useState(initialSearch);

  // Back/forward or a status tab changed the URL: show that search, unless it is the one we asked for.
  if (initialSearch !== urlSearch) {
    setUrlSearch(initialSearch);
    if (initialSearch !== requested) {
      setRequested(initialSearch);
      setValue(initialSearch);
    }
  }

  function navigate(next: string) {
    setRequested(next);
    startTransition(() => router.replace(salesListHref(next, status), { scroll: false }));
  }

  useEffect(() => {
    const next = value.trim();
    if (next === requested) return;
    const timer = setTimeout(() => navigate(next), SALES_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // navigate only depends on router/status, which are covered below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, requested, status, router]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = value.trim();
    if (next !== requested) navigate(next);
  }

  return (
    <form action={SALES_SEARCH_PATH} method="get" role="search" onSubmit={submit}
      className="mt-5 rounded-md border border-line bg-cloud p-4 print:hidden">
      <label htmlFor="sales-search" className="mb-1 block text-sm font-medium text-ink">Search</label>
      <div className="flex flex-wrap items-center gap-3">
        <input id="sales-search" name="q" type="search" maxLength={SALES_SEARCH_MAX_LENGTH} autoComplete="off"
          value={value} onChange={(event) => setValue(event.target.value)}
          placeholder="Search sales by transaction no., customer or employee…"
          aria-describedby="sales-search-hint" className="form-input min-w-0 flex-1" />
        {status && <input type="hidden" name="status" value={status} />}
        {value && <button type="button" onClick={() => { setValue(''); navigate(''); }}
          className="text-sm font-medium text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Clear</button>}
      </div>
      <p id="sales-search-hint" aria-live="polite" className="mt-1 text-xs text-muted">
        {pending ? 'Searching…' : 'Results update as you type.'}
      </p>
    </form>
  );
}
