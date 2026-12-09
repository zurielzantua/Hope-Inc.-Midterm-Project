'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import { LIVE_SEARCH_DELAY_MS, LIVE_SEARCH_MAX_LENGTH, liveSearchChanged, liveSearchHref } from '@/lib/live-search';

type LiveSearchProps = {
  id: string;
  label: string;
  placeholder: string;
  initialValue: string;
  /** List path used by the no-JavaScript fallback form, for example /erp/modules/customer. */
  action: string;
  /** Extra query values kept by the no-JavaScript fallback (for example the status tab). */
  hiddenFields?: Record<string, string>;
  param?: string;
};

/**
 * Reusable search box that filters a server-rendered list as you type
 * (guide Fig. 9, callout 2). After a short pause it replaces the URL query
 * (?q=...), so the server reloads the list with the same rights checks as
 * before; the status tab and other parameters are kept. Enter searches at
 * once, and the clear button (×) empties the search. Without JavaScript it
 * still works as a normal GET form.
 */
export function LiveSearch({ id, label, placeholder, initialValue, action, hiddenFields = {}, param = 'q' }: LiveSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const [value, setValue] = useState(initialValue);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSent = useRef(initialValue);

  // Follow the URL only when it changes from elsewhere (back button, another link),
  // so text typed while a search is loading is never overwritten.
  useEffect(() => {
    const fromUrl = searchParams.get(param) ?? '';
    if (fromUrl !== lastSent.current) setValue(fromUrl);
    lastSent.current = fromUrl;
  }, [searchParams, param]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function navigate(next: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!liveSearchChanged(query, next, param)) return;
    lastSent.current = next.trim() ? next.slice(0, LIVE_SEARCH_MAX_LENGTH) : '';
    startTransition(() => router.replace(liveSearchHref(pathname, query, next, param), { scroll: false }));
  }

  function onChange(next: string) {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate(next), LIVE_SEARCH_DELAY_MS);
  }

  return (
    <form
      role="search"
      action={action}
      method="get"
      className="w-full min-w-0 lg:max-w-md"
      onSubmit={(event) => { event.preventDefault(); navigate(value); }}
    >
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <MagnifyingGlass size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          id={id}
          name={param}
          type="text"
          inputMode="search"
          autoComplete="off"
          maxLength={LIVE_SEARCH_MAX_LENGTH}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape' && value) { event.preventDefault(); setValue(''); navigate(''); } }}
          placeholder={placeholder}
          aria-busy={pending}
          className="form-input pl-9 pr-10"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => { setValue(''); navigate(''); inputRef.current?.focus(); }}
            className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {Object.entries(hiddenFields).map(([name, fieldValue]) => <input key={name} type="hidden" name={name} value={fieldValue} />)}
      <p className="sr-only" role="status" aria-live="polite">{pending ? 'Updating results…' : ''}</p>
    </form>
  );
}
