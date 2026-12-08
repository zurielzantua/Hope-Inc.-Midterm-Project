import Link from 'next/link';
import { statusTabHref, statusTabOrder, type StatusCounts, type StatusTabValue } from '@/lib/status-tabs';

type StatusTabsProps = {
  basePath: string;
  label: string;
  current: StatusTabValue;
  counts: StatusCounts;
  search?: string;
};

// Admin/Superadmin status tabs (guide Fig. 9, callout 1): Active / Inactive / All with counts.
export function StatusTabs({ basePath, label, current, counts, search = '' }: StatusTabsProps) {
  return (
    <nav aria-label={label} className="mt-5">
      <ul className="inline-flex flex-wrap gap-1 rounded-md bg-cloud p-1">
        {statusTabOrder.map(({ value, label: tabLabel }) => {
          const selected = value === current;
          return (
            <li key={value}>
              <Link
                href={statusTabHref(basePath, value, search)}
                aria-current={selected ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center rounded px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal ${selected ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'}`}
              >
                {tabLabel} ({counts[value]})
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
