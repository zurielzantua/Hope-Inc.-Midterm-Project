'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/app/ui';

export function SaleDetailStatusAction({ transactionNo, productCode, isDeleted }: {
  transactionNo: string;
  productCode: string;
  isDeleted: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const verb = isDeleted ? 'restore' : 'delete';
  const label = isDeleted ? 'Restore' : 'Delete';

  async function changeStatus() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/sales/${encodeURIComponent(transactionNo)}/details/${encodeURIComponent(productCode)}/status`, {
        method: 'PATCH', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: !isDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Sale Detail status could not be changed. Try again.');
        return;
      }
      router.refresh();
    } catch {
      setError('Sale Detail status could not be changed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <span className="inline-flex flex-col items-start gap-1">
    <button type="button" onClick={() => setConfirming(true)} disabled={busy} className="button-link">
      {busy ? 'Saving…' : label}
    </button>
    {confirming && <ConfirmDialog open title={`${label} Sale Detail line?`} message={`Are you sure you want to ${verb} this Sale Detail line?`}
      confirmLabel={label} tone={isDeleted ? 'primary' : 'danger'}
      onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); void changeStatus(); }} />}
    {error && <span role="alert" className="max-w-56 text-xs text-error">{error}</span>}
  </span>;
}
