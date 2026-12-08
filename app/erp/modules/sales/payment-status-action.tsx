'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/app/ui';

export function PaymentStatusAction({
  transactionNo,
  receiptNo,
  isDeleted,
}: {
  transactionNo: string;
  receiptNo: string;
  isDeleted: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const verb = isDeleted ? 'restore' : 'delete';
  const label = isDeleted ? 'Restore' : 'Delete';

  async function changeStatus() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch(
        `/api/sales/${encodeURIComponent(transactionNo)}/payments/${encodeURIComponent(receiptNo)}/status`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isDeleted: !isDeleted }),
        },
      );
      const result = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : 'Payment status could not be changed. Try again.');
        return;
      }
      router.refresh();
    } catch {
      setError('Payment status could not be changed. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" onClick={() => setConfirming(true)} disabled={saving} className="button-link">
        {saving ? 'Saving…' : label}
      </button>
      {confirming && <ConfirmDialog open title={`${label} Payment?`} message={`Are you sure you want to ${verb} this Payment? The sale balance will be updated.`}
        confirmLabel={label} tone={isDeleted ? 'primary' : 'danger'}
        onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); void changeStatus(); }} />}
      {error && <span role="alert" className="max-w-48 whitespace-normal text-xs text-error">{error}</span>}
    </div>
  );
}
