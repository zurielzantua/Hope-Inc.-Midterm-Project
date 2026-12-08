import Link from 'next/link';
import { CaretRight } from '@phosphor-icons/react/dist/ssr';

export type Crumb = { label: string; href?: string };

/**
 * Breadcrumb trail for nested pages (Add/Edit, History, Details). The last crumb is the
 * current page: it has no link and carries aria-current="page".
 */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className="print:hidden">
      <ol className="flex flex-wrap items-center gap-1 text-meta text-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1">
              {index > 0 && <CaretRight size={12} aria-hidden="true" className="shrink-0" />}
              {item.href && !last ? (
                <Link href={item.href} className="rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{item.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className={last ? 'font-medium text-ink' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
