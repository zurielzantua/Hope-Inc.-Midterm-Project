'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/app/ui/confirm-dialog';

// Deleting is about the record, not employment: the dialog says so explicitly.
const DELETE_MESSAGE = 'Move this employee record to Inactive? This does not change their separation date, and history is retained.';
const RESTORE_MESSAGE = 'Restore this employee record? It will appear in the Active list again. Employment and separation details are unchanged.';

export function EmployeeStatusAction({ employeeNo, isDeleted, canDelete, canRestore, variant = 'link' }: {
  employeeNo: string;
  isDeleted: boolean;
  canDelete: boolean;
  canRestore: boolean;
  /** "button" renders the trigger as a secondary button (profile header). */
  variant?: 'link' | 'button';
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const nextIsDeleted = !isDeleted;
  const cancel = useCallback(() => setConfirming(false), []);
  if (isDeleted ? !canRestore : !canDelete) return null;

  // Nothing is sent until the person confirms in the dialog.
  async function changeStatus() {
    setConfirming(false);
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/employee/${encodeURIComponent(employeeNo)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: nextIsDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Employee status could not be changed. Try again.');
        return;
      }
      const query = new URLSearchParams(window.location.search);
      query.set('notice', nextIsDeleted ? 'deleted' : 'restored');
      router.replace(`/erp/modules/human-resources/employees?${query.toString()}`);
    } catch {
      setError('Employee status could not be changed. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const actionLabel = isDeleted ? 'Restore' : 'Delete';
  const triggerClass = variant === 'button'
    ? (isDeleted ? 'button-secondary' : 'button-danger')
    : `button-link ${isDeleted ? '' : 'text-danger decoration-danger/40 hover:decoration-danger focus-visible:ring-danger'}`;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={() => { if (!saving) setConfirming(true); }} disabled={saving} aria-busy={saving}
        aria-label={`${actionLabel} employee record ${employeeNo}`} className={triggerClass}>
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Delete'}
      </button>
      {error && <span role="alert" className="max-w-56 whitespace-normal text-meta text-danger">{error}</span>}
      {confirming && (
        <ConfirmDialog
          open={confirming}
          title={isDeleted ? `Restore employee record ${employeeNo}?` : `Delete employee record ${employeeNo}?`}
          message={nextIsDeleted ? DELETE_MESSAGE : RESTORE_MESSAGE}
          confirmLabel={actionLabel}
          tone={isDeleted ? 'primary' : 'danger'}
          onConfirm={changeStatus}
          onCancel={cancel}
        />
      )}
    </span>
  );
}
