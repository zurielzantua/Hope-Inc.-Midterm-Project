'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function EmployeeHistoryStatusAction({ employeeNo, jobCode, effectiveDate, isDeleted, canDelete, canRestore }: {
  employeeNo: string;
  jobCode: string;
  effectiveDate: string;
  isDeleted: boolean;
  canDelete: boolean;
  canRestore: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const nextIsDeleted = !isDeleted;
  if (isDeleted ? !canRestore : !canDelete) return null;

  async function changeStatus() {
    if (saving) return;
    if (nextIsDeleted && !window.confirm('Move this Job History entry to Inactive? Its historical data will be retained.')) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/employee/${encodeURIComponent(employeeNo)}/history/${encodeURIComponent(jobCode)}/${encodeURIComponent(effectiveDate)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: nextIsDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Job History status could not be changed. Try again.');
        return;
      }
      const query = new URLSearchParams(window.location.search);
      query.set('notice', nextIsDeleted ? 'deleted' : 'restored');
      router.replace(`/erp/modules/human-resources/employees/${encodeURIComponent(employeeNo)}/history?${query.toString()}`);
    } catch {
      setError('Job History status could not be changed. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={changeStatus} disabled={saving} aria-busy={saving}
        className="text-sm font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal disabled:opacity-60">
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Soft delete'}
      </button>
      {error && <span role="alert" className="max-w-56 text-xs text-error">{error}</span>}
    </span>
  );
}
