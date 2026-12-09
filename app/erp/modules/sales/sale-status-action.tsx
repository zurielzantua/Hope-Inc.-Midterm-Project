'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/app/ui/confirm-dialog';

const DELETE_MESSAGE = 'Mark this sale as inactive? It can be restored later by an Admin.';
const RESTORE_MESSAGE = 'Restore this sale? It will appear in the Active list again with its line items.';

export function SaleStatusAction({ transactionNo, isDeleted, canDelete, canRestore }: {
  transactionNo: string;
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
      const response = await fetch(`/api/sales/${encodeURIComponent(transactionNo)}/status`, {
        method: 'PATCH', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: nextIsDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Sale status could not be changed. Try again.');
        return;
      }
      // Keep the current search and status tab in the URL; only the notice changes.
      const params = new URLSearchParams(window.location.search);
      params.set('notice', nextIsDeleted ? 'deleted' : 'restored');
      router.replace(`/erp/modules/sales?${params.toString()}`);
      router.refresh();
    } catch {
      setError('Sale status could not be changed. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const actionLabel = isDeleted ? 'Restore' : 'Delete';
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={() => { if (!saving) setConfirming(true); }} disabled={saving} aria-busy={saving}
        aria-label={`${actionLabel} sale ${transactionNo}`}
        className={`button-link ${isDeleted ? '' : 'text-danger decoration-danger/40 hover:decoration-danger focus-visible:ring-danger'}`}>
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Delete'}
      </button>
      {error && <span role="alert" className="max-w-56 whitespace-normal text-meta text-danger">{error}</span>}
      {confirming && (
        <ConfirmDialog
          open={confirming}
          title={`${actionLabel} sale ${transactionNo}?`}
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
