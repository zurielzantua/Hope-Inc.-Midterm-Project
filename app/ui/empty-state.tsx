import type { ReactNode } from 'react';
import { MagnifyingGlass, Tray } from '@phosphor-icons/react/dist/ssr';

/**
 * Explains an empty list and offers the next step (DESIGN.md §8).
 * kind="no-data": nothing recorded yet. kind="no-results": the search or tab filtered everything out.
 */
export function EmptyState({ kind = 'no-data', title, description, action }: {
  kind?: 'no-data' | 'no-results';
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  const Icon = kind === 'no-results' ? MagnifyingGlass : Tray;
  return (
    <div className="flex flex-col items-center rounded-panel border border-dashed border-line-strong/60 bg-surface px-6 py-10 text-center">
      <Icon size={32} aria-hidden="true" className="text-muted" />
      <p className="mt-3 text-section text-ink">{title}</p>
      {description && <div className="mt-1 max-w-md text-sm text-muted">{description}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">{action}</div>}
    </div>
  );
}
