import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';

/**
 * Bordered table panel with its own horizontal scroll region (DESIGN.md §8).
 * The region is focusable and labelled so keyboard users can scroll it; edge
 * shadows (.table-scroll) show while more columns are off-screen.
 */
export function Table({ label, caption, minWidth = '42rem', children, className = '' }: {
  /** Accessible name for the scroll region, e.g. "Customer records". */
  label: string;
  /** Screen-reader caption; defaults to the label. */
  caption?: string;
  /** Minimum table width before the region scrolls. */
  minWidth?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role="region" aria-label={label} tabIndex={0}
      className={`table-scroll relative overflow-x-auto rounded-panel border border-line shadow-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${className}`}>
      <table className="w-full border-collapse text-left text-table" style={{ minWidth }}>
        <caption className="sr-only">{caption ?? label}</caption>
        {children}
      </table>
    </div>
  );
}

/** Table head: muted background; `sticky` keeps it visible in long lists. */
export function THead({ children, sticky = false }: { children: ReactNode; sticky?: boolean }) {
  return <thead className={`bg-subtle text-meta font-semibold text-muted ${sticky ? 'sticky top-0 z-10' : ''}`}>{children}</thead>;
}

type ThProps = ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean };

/** Column header. `numeric` right-aligns money/quantity columns. */
export function Th({ numeric = false, className = '', scope = 'col', children, ...rest }: ThProps) {
  return (
    <th scope={scope} className={`whitespace-nowrap px-3 py-2.5 font-semibold ${numeric ? 'text-right' : ''} ${className}`} {...rest}>
      {children}
    </th>
  );
}

type TdProps = TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean; muted?: boolean };

/** Body cell. `numeric` right-aligns with tabular numerals; `muted` for metadata such as Stamp. */
export function Td({ numeric = false, muted = false, className = '', children, ...rest }: TdProps) {
  return (
    <td className={`px-3 py-2 align-middle ${numeric ? 'whitespace-nowrap text-right tabular-nums' : ''} ${muted ? 'text-meta text-muted' : ''} ${className}`} {...rest}>
      {children}
    </td>
  );
}

/** Row header cell for the record key (Customer No., Product Code…). */
export function RowHeader({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <th scope="row" className={`whitespace-nowrap px-3 py-2 text-left align-middle font-semibold tabular-nums ${className}`}>{children}</th>;
}

/** Row classes: inactive rows are shaded but keep full text contrast (never opacity). */
export function rowClass(inactive = false) {
  return `border-t border-line transition-colors duration-fast ${inactive ? 'bg-inactive' : 'bg-surface hover:bg-subtle'}`;
}

/** Compact, always-visible row actions (Edit, Delete, Restore, History). */
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-nowrap items-center gap-x-4">{children}</div>;
}
