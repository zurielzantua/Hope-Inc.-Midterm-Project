'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/app/ui/confirm-dialog';

const DELETE_MESSAGE = 'Mark this product as inactive? A product with active prices cannot be deleted; delete its prices first.';
const RESTORE_MESSAGE = 'Restore this product? It will appear in the Active list again.';

export function ProductStatusAction({ productCode, isDeleted, canDelete, canRestore }: {
  productCode: string;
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
      const response = await fetch(`/api/product/${encodeURIComponent(productCode)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: nextIsDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string' ? result.error : 'Product status could not be changed. Try again.');
        return;
      }
      const query = new URLSearchParams(window.location.search);
      query.set('notice', nextIsDeleted ? 'deleted' : 'restored');
      router.replace(`/erp/modules/product?${query.toString()}`);
    } catch {
      setError('Product status could not be changed. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const actionLabel = isDeleted ? 'Restore' : 'Delete';
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={() => { if (!saving) setConfirming(true); }} disabled={saving} aria-busy={saving}
        aria-label={`${actionLabel} product ${productCode}`}
        className={`button-link ${isDeleted ? '' : 'text-danger decoration-danger/40 hover:decoration-danger focus-visible:ring-danger'}`}>
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Delete'}
      </button>
      {error && <span role="alert" className="max-w-56 whitespace-normal text-meta text-danger">{error}</span>}
      {confirming && (
        <ConfirmDialog
          open={confirming}
          title={isDeleted ? `Restore product ${productCode}?` : `Delete product ${productCode}?`}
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
