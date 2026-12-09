export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const TONE_CLASS: Record<BadgeTone, string> = {
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning',
  danger: 'bg-danger-tint text-danger',
  neutral: 'bg-surface text-neutral ring-1 ring-inset ring-line-strong/40',
  info: 'bg-primary-tint text-primary',
};

// Default tone for each status word used across the ERP (DESIGN.md §11).
const STATUS_TONE: Record<string, BadgeTone> = {
  active: 'success', paid: 'success', approved: 'success', restored: 'success', 'fully paid': 'success',
  pending: 'warning', overpaid: 'warning', 'partially paid': 'warning', partial: 'warning', draft: 'warning', unpaid: 'warning',
  blocked: 'danger', deleted: 'danger', failed: 'danger', overdue: 'danger',
  inactive: 'neutral', separated: 'neutral', closed: 'neutral',
};

/**
 * Status shown as text in a tinted pill (never colour alone). The tone is picked from
 * the status word; pass `tone` to override it.
 */
export function StatusBadge({ status, tone, className = '' }: { status: string; tone?: BadgeTone; className?: string }) {
  const resolved = tone ?? STATUS_TONE[status.trim().toLowerCase()] ?? 'neutral';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-meta font-semibold ${TONE_CLASS[resolved]} ${className}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {status}
    </span>
  );
}
