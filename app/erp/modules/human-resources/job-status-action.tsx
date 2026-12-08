'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/app/ui/confirm-dialog';

const DELETE_MESSAGE = 'Move this job to Inactive? It can be restored later.';
const RESTORE_MESSAGE = 'Restore this job? It will appear in the Active list again.';

export function JobStatusAction({ jobCode, isDeleted, canDelete, canRestore }: {
  jobCode: string;
  isDeleted: boolean;
  canDelete: boolean;
  canRestore: boolean;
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
      const response = await fetch(`/api/job/${encodeURIComponent(jobCode)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: nextIsDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Job status could not be changed. Try again.');
        return;
      }
      const query = new URLSearchParams(window.location.search);
      query.set('notice', nextIsDeleted ? 'deleted' : 'restored');
      router.replace(`/erp/modules/human-resources/jobs?${query.toString()}`);
    } catch {
      setError('Job status could not be changed. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const actionLabel = isDeleted ? 'Restore' : 'Delete';
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={() => { if (!saving) setConfirming(true); }} disabled={saving} aria-busy={saving}
        aria-label={`${actionLabel} job ${jobCode}`}
        className={`button-link ${isDeleted ? '' : 'text-danger decoration-danger/40 hover:decoration-danger focus-visible:ring-danger'}`}>
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Delete'}
      </button>
      {error && <span role="alert" className="max-w-56 whitespace-normal text-meta text-danger">{error}</span>}
      {confirming && (
        <ConfirmDialog
          open={confirming}
          title={isDeleted ? `Restore job ${jobCode}?` : `Delete job ${jobCode}?`}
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
