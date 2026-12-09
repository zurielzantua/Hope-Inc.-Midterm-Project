import type { ReactNode } from 'react';
import { CheckCircle, Info, Warning, WarningCircle } from '@phosphor-icons/react/dist/ssr';

export type NoticeTone = 'success' | 'error' | 'warning' | 'info';

const STYLES: Record<NoticeTone, { box: string; icon: typeof Info; colour: string }> = {
  success: { box: 'border-success/30 bg-success-tint', icon: CheckCircle, colour: 'text-success' },
  error: { box: 'border-danger/30 bg-danger-tint', icon: WarningCircle, colour: 'text-danger' },
  warning: { box: 'border-warning/30 bg-warning-tint', icon: Warning, colour: 'text-warning' },
  info: { box: 'border-primary/25 bg-primary-tint', icon: Info, colour: 'text-primary' },
};

/**
 * Inline feedback banner placed near the page title or above form actions.
 * Errors use role="alert" (announced at once); the rest use role="status".
 */
export function Notice({ tone = 'info', title, children, className = '', id, focusable = false }: {
  tone?: NoticeTone;
  title?: string;
  children?: ReactNode;
  className?: string;
  id?: string;
  /** Lets a form move focus here after a failed submit (error summary). */
  focusable?: boolean;
}) {
  const { box, icon: Icon, colour } = STYLES[tone];
  return (
    <div id={id} role={tone === 'error' ? 'alert' : 'status'} tabIndex={focusable ? -1 : undefined}
      className={`flex gap-3 rounded-panel border px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${box} ${className}`}>
      <Icon size={20} aria-hidden="true" className={`shrink-0 ${colour}`} />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
