import { Briefcase, SignOut } from '@phosphor-icons/react/dist/ssr';
import { StatusBadge } from '@/app/ui/status-badge';

/*
 * Two different facts about an employee must never look alike:
 * - Employment (HR fact): Employed, or Separated on a Separation Date. Shown as a square
 *   tag with an icon; a separated employee's record stays Active and is never shaded.
 * - Record status (data fact, managers only): Active, or Inactive after Delete. Shown as
 *   the round StatusBadge pill; Inactive rows are also shaded and offer Restore.
 */

/** Employment tag: "Employed" (neutral outline) or "Separated" (amber, sign-out icon). */
export function EmploymentBadge({ label }: { label: 'Employed' | 'Separated' }) {
  const separated = label === 'Separated';
  const Icon = separated ? SignOut : Briefcase;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-control border px-1.5 py-0.5 text-meta font-semibold ${
      separated ? 'border-warning/40 bg-warning-tint text-warning' : 'border-line-strong/50 bg-surface text-ink'}`}>
      <Icon size={16} aria-hidden="true" className="shrink-0" />
      {label}
    </span>
  );
}

/** Record status pill (Active / Inactive). `prefix` adds "Record" for places without a column header. */
export function RecordStatusBadge({ inactive, prefix = false }: { inactive: boolean; prefix?: boolean }) {
  const status = inactive ? 'Inactive' : 'Active';
  return <StatusBadge status={prefix ? `Record ${status.toLowerCase()}` : status} tone={inactive ? 'neutral' : 'success'} />;
}

/** Separation Date cell content: the date with a Separated tag, or an em dash while employed. */
export function SeparationDate({ date, formatted }: { date: string | null | undefined; formatted: string }) {
  if (!date) return <>—</>;
  return (
    <span className="inline-flex items-center gap-2">
      <EmploymentBadge label="Separated" />
      <time dateTime={date} className="tabular-nums">{formatted}</time>
    </span>
  );
}
