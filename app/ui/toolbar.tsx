import type { ReactNode } from 'react';

/**
 * List toolbar: search first, then status tabs and other filters. Side by side
 * from 1024px, stacked below. Hidden in print.
 */
export function Toolbar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between print:hidden ${className}`}>
      {children}
    </div>
  );
}
