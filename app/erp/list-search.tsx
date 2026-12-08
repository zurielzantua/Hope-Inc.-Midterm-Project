'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { LIST_SEARCH_DELAY_MS, LIST_SEARCH_MAX_LENGTH, listSearchHref } from '@/lib/list-search';

/**
 * Search box that filters a list while the user types (guide Fig. 9, callout 2).
 * Each pause in typing replaces the URL query (`?q=…`), so the server component
 * re-runs its access-checked, server-side search. No Search/Clear submit is needed.
 */
export function ListSearch({
  param = 'q',
  placeholder,
  label,
  id,
  defaultValue = '',
  maxLength = LIST_SEARCH_MAX_LENGTH,
}: {
  param?: string;
  placeholder: string;
  label: string;
  id: string;
  defaultValue?: string;
  maxLength?: number;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow URL changes made elsewhere (status tabs, back/forward) unless the user is typing.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setValue(defaultValue);
  }, [defaultValue]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function navigate(next: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const { pathname, search } = window.location;
    const href = listSearchHref(pathname, search, param, next);
    if (href === `${pathname}${search}`) return;
    startTransition(() => router.replace(href, { scroll: false }));
  }

  function change(next: string) {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate(next), LIST_SEARCH_DELAY_MS);
  }

  function clear() {
    setValue('');
    navigate('');
    inputRef.current?.focus();
  }

  return (
    <form role="search" method="get" className="min-w-0 flex-1"
      onSubmit={(event) => { event.preventDefault(); navigate(value); }}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      <div className="relative">
        <input ref={inputRef} id={id} name={param} type="text" inputMode="search" enterKeyHint="search"
          autoComplete="off" spellCheck={false} maxLength={maxLength} value={value} placeholder={placeholder}
          aria-busy={pending} className="form-input pr-11"
          onChange={(event) => change(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape' && value) { event.preventDefault(); clear(); } }} />
        {value && (
          <button type="button" onClick={clear} aria-label={`Clear ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-lg text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>
    </form>
  );
}
