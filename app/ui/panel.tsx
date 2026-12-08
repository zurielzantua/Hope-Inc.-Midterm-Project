import type { ReactNode } from 'react';

/** White work surface with the single elevation level (DESIGN.md §4). */
export function Panel({ children, className = '', ...rest }: {
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  return <section className={`rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6 ${className}`} {...rest}>{children}</section>;
}
