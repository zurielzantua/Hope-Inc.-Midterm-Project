'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function PriceStatusAction({ productCode, effectiveDate, isDeleted }: { productCode: string; effectiveDate: string; isDeleted: boolean }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const nextIsDeleted = !isDeleted;

  async function changeStatus() {
    if (saving) return;
    if (nextIsDeleted && !window.confirm('Soft-delete this price record? It will remain in history but will no longer affect current-price calculations.')) return;
    setSaving(true);
    setError('');
    const failure = nextIsDeleted ? 'Price could not be deactivated.' : 'Price could not be restored.';
    try {
      const response = await fetch(`/api/product/${encodeURIComponent(productCode)}/price-history/${encodeURIComponent(effectiveDate)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDeleted: nextIsDeleted }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string' ? result.error : `${failure} Try again.`);
        return;
      }
      const query = new URLSearchParams(window.location.search);
      query.set('notice', nextIsDeleted ? 'deleted' : 'restored');
      router.replace(`/erp/modules/product/${encodeURIComponent(productCode)}/price-history?${query.toString()}`);
    } catch {
      setError(`${failure} Check your connection and try again.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={changeStatus} disabled={saving} aria-busy={saving} className="text-sm font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal disabled:opacity-60">
        {saving ? 'Saving…' : isDeleted ? 'Restore' : 'Soft delete'}
      </button>
      {error && <span role="alert" className="max-w-56 text-xs text-error">{error}</span>}
    </span>
  );
}
