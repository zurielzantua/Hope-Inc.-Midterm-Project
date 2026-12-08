'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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

  async function changeStatus() {
    const verb = isDeleted ? 'restore' : 'delete';
    if (saving || !window.confirm(`Are you sure you want to ${verb} this Payment?`)) return;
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
      <button type="button" onClick={changeStatus} disabled={saving}
        className="font-medium text-teal underline disabled:cursor-not-allowed disabled:opacity-60">
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Delete'}
      </button>
      {error && <span role="alert" className="max-w-48 whitespace-normal text-xs text-error">{error}</span>}
    </div>
  );
}
