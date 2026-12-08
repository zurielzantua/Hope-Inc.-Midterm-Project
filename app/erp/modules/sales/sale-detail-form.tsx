'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { SaleProductOption } from '@/lib/sales-details';

export function SaleDetailForm({ transactionNo, products, mode, oldProductCode, initialProductCode = '', initialQuantity = '1' }: {
  transactionNo: string;
  products: SaleProductOption[];
  mode: 'add' | 'edit';
  oldProductCode?: string;
  initialProductCode?: string;
  initialQuantity?: string;
}) {
  const router = useRouter();
  const [productCode, setProductCode] = useState(initialProductCode);
  const [quantity, setQuantity] = useState(initialQuantity);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const selected = products.find((product) => product.productCode === productCode);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const endpoint = mode === 'add'
        ? `/api/sales/${encodeURIComponent(transactionNo)}/details`
        : `/api/sales/${encodeURIComponent(transactionNo)}/details/${encodeURIComponent(oldProductCode ?? '')}`;
      const response = await fetch(endpoint, {
        method: mode === 'add' ? 'POST' : 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productCode, quantity }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Sale Detail could not be saved. Try again.');
        return;
      }
      if (mode === 'add') {
        // The add form stays mounted on the details page: clear it for the next line.
        setProductCode('');
        setQuantity('1');
      }
      router.replace(`/erp/modules/sales/${encodeURIComponent(transactionNo)}/details`);
      router.refresh();
    } catch {
      setError('Sale Detail could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-md border border-line bg-surface p-5 shadow-soft">
      <h2 className="font-display text-lg font-bold text-navy">{mode === 'add' ? 'Add Sale Detail' : 'Edit Sale Detail'}</h2>
      <p className="mt-1 text-sm text-muted">Unit price is selected from active Price History effective on the Sales Date.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3 sm:items-end">
        <div className="sm:col-span-2">
          <label htmlFor="sale-detail-product" className="mb-1 block text-sm font-medium text-ink">Product *</label>
          <select id="sale-detail-product" value={productCode} onChange={(event) => setProductCode(event.target.value)}
            required disabled={saving || products.length === 0} className="form-input">
            <option value="" disabled>Select an eligible Product</option>
            {products.map((product) => <option key={product.productCode} value={product.productCode}>
              {product.productCode}{product.description ? ` · ${product.description}` : ''} · {product.unitPrice ?? 'No eligible price'}
            </option>)}
          </select>
          {products.length === 0 && <p className="mt-1 text-sm text-muted">No active Product has a price effective on this Sales Date.</p>}
        </div>
        <div>
          <label htmlFor="sale-detail-quantity" className="mb-1 block text-sm font-medium text-ink">Quantity *</label>
          <input id="sale-detail-quantity" type="text" inputMode="decimal" autoComplete="off" required maxLength={11}
            pattern="[0-9]+(\.[0-9]{1,2})?" value={quantity} onChange={(event) => setQuantity(event.target.value)}
            disabled={saving} className="form-input" />
        </div>
      </div>
      {selected && <p className="mt-3 text-sm text-ink">Effective unit price: {selected.unitPrice ?? 'Unavailable'}</p>}
      {error && <p role="alert" className="mt-4 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Link href={`/erp/modules/sales/${encodeURIComponent(transactionNo)}/details`} className="button-secondary">Cancel</Link>
        <button type="submit" disabled={saving || products.length === 0} className="button-primary disabled:cursor-not-allowed disabled:opacity-60">
          {saving ? 'Saving…' : mode === 'add' ? 'Add Line' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
