'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isPaymentBeforeSale, PAYMENT_BEFORE_SALE_MESSAGE } from '@/lib/payments';

export function PaymentForm({ transactionNo, salesDate = null }: { transactionNo: string; salesDate?: string | null }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const values = new FormData(event.currentTarget);
    if (isPaymentBeforeSale(String(values.get('paymentDate') ?? ''), salesDate)) {
      setError(PAYMENT_BEFORE_SALE_MESSAGE);
      setSaving(false);
      return;
    }
    try {
      const response = await fetch(`/api/sales/${encodeURIComponent(transactionNo)}/payments`, {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptNo: String(values.get('receiptNo') ?? ''),
          paymentDate: String(values.get('paymentDate') ?? ''),
          amount: String(values.get('amount') ?? ''),
        }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : 'Payment could not be saved. Try again.');
        return;
      }
      router.replace(`/erp/modules/sales/${encodeURIComponent(transactionNo)}/payments?notice=recorded`);
    } catch {
      setError('Payment could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-md border border-line bg-surface p-5 shadow-soft">
      <h2 className="font-display text-lg font-bold text-navy">Record Payment</h2>
      <p className="mt-1 text-sm text-muted">Enter the official receipt details for this Sale.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3 sm:items-end">
        <div>
          <label htmlFor="payment-receipt" className="mb-1 block text-sm font-medium text-ink">OR No. *</label>
          <input id="payment-receipt" name="receiptNo" type="text" required maxLength={8} minLength={8}
            pattern="OR[0-9]{6}" autoComplete="off" disabled={saving} className="form-input" placeholder="OR000001" />
        </div>
        <div>
          <label htmlFor="payment-date" className="mb-1 block text-sm font-medium text-ink">Payment Date *</label>
          <input id="payment-date" name="paymentDate" type="date" required min={salesDate ?? undefined}
            aria-describedby={salesDate ? 'payment-date-hint' : undefined} disabled={saving} className="form-input" />
          {salesDate && <p id="payment-date-hint" className="mt-1 text-xs text-muted">On or after the Sales Date ({salesDate}).</p>}
        </div>
        <div>
          <label htmlFor="payment-amount" className="mb-1 block text-sm font-medium text-ink">Amount *</label>
          <input id="payment-amount" name="amount" type="text" inputMode="decimal" required maxLength={11}
            pattern="[0-9]+(\.[0-9]{1,2})?" autoComplete="off" disabled={saving} className="form-input" placeholder="0.00" />
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Link href={`/erp/modules/sales/${encodeURIComponent(transactionNo)}/payments`} className="button-secondary">Cancel</Link>
        <button type="submit" disabled={saving} className="button-primary disabled:cursor-not-allowed disabled:opacity-60">
          {saving ? 'Saving…' : 'Record Payment'}
        </button>
      </div>
    </form>
  );
}
