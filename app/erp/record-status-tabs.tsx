import Link from 'next/link';

export type RecordStatusFilter = 'active' | 'inactive' | 'all';
export type RecordStatusCounts = { active: number; inactive: number; all: number };

const tabs: { value: RecordStatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

export function recordStatusHref(
  basePath: string,
  status: RecordStatusFilter,
  search: string,
  statusParam = 'status',
  extraParams: Record<string, string> = {},
) {
  const params = new URLSearchParams({ [statusParam]: status });
  if (search) params.set('q', search);
  for (const [name, value] of Object.entries(extraParams)) if (value) params.set(name, value);
  return `${basePath}?${params.toString()}`;
}

/**
 * Admin/Superadmin status tabs (guide Fig. 9, callout 1): Active / Inactive / All with counts.
 * Counts come from server-side exact count queries. Users never receive this component.
 * Rendered as a segmented control; the current tab is marked with aria-current and weight,
 * not colour alone. The component has no outer margin: place it in a <Toolbar>.
 */
export function RecordStatusTabs({ basePath, current, counts, search, label, statusParam = 'status', extraParams = {} }: {
  basePath: string;
  current: RecordStatusFilter;
  counts: RecordStatusCounts;
  search: string;
  label: string;
  statusParam?: string;
  extraParams?: Record<string, string>;
}) {
  return (
    <nav aria-label={label} className="shrink-0 print:hidden">
      <ul className="inline-flex max-w-full flex-wrap gap-1 rounded-control border border-line bg-subtle p-1">
        {tabs.map((tab) => {
          const selected = tab.value === current;
          return (
            <li key={tab.value}>
              <Link href={recordStatusHref(basePath, tab.value, search, statusParam, extraParams)} aria-current={selected ? 'page' : undefined}
                className={`inline-flex min-h-8 items-center whitespace-nowrap rounded px-3 text-sm tabular-nums transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selected ? 'bg-surface font-semibold text-ink shadow-panel ring-1 ring-line' : 'font-medium text-muted hover:bg-surface/70 hover:text-ink'}`}>
                {tab.label} ({counts[tab.value]})
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
