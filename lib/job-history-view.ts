/**
 * Presentation helpers for the Job History list (guide Figs. 16/17, prototype Job History).
 * Pure functions with no imports, so pages and tests can use them directly.
 */
export type JobHistoryStatusFilter = 'active' | 'inactive' | 'all';
export type JobHistoryStatusCounts = { active: number; inactive: number; all: number };

type SortableHistory = { effectiveDate: string; jobCode: string };
type StatusHistory = { recordStatus?: 'active' | 'inactive' };

const statusFilters = new Set<JobHistoryStatusFilter>(['active', 'inactive', 'all']);

/** Manager status tab from the URL; anything else falls back to All. */
export function parseJobHistoryStatus(value: unknown): JobHistoryStatusFilter {
  return typeof value === 'string' && statusFilters.has(value as JobHistoryStatusFilter)
    ? value as JobHistoryStatusFilter
    : 'all';
}

/** Newest effective date first, as in the prototype; ties keep a stable job-code order. */
export function sortJobHistoryNewestFirst<T extends SortableHistory>(records: readonly T[]): T[] {
  return [...records].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || a.jobCode.localeCompare(b.jobCode));
}

export function jobHistoryStatusCounts(records: readonly StatusHistory[]): JobHistoryStatusCounts {
  const inactive = records.filter(({ recordStatus }) => recordStatus === 'inactive').length;
  return { active: records.length - inactive, inactive, all: records.length };
}

export function filterJobHistoryByStatus<T extends StatusHistory>(records: readonly T[], status: JobHistoryStatusFilter): T[] {
  if (status === 'all') return [...records];
  return records.filter(({ recordStatus }) => (recordStatus === 'inactive' ? 'inactive' : 'active') === status);
}

/** Salary as money: "$" with thousands separators and two decimals ("48000.5" -> "$48,000.50"). */
export function formatSalary(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const text = String(value).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return text;
  const whole = match[1].replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${whole}.${(match[2] ?? '').padEnd(2, '0')}`;
}
