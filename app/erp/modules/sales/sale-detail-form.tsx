'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { SaleProductOption } from '@/lib/sales-details';
import { Button, Notice, formatMoney } from '@/app/ui';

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
  const usesEffectivePrice = mode === 'add' || productCode !== oldProductCode;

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
    <form onSubmit={submit} aria-busy={saving} className="min-w-0 rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
      {mode === 'add' ? <h2 className="text-section">Add Sale Detail</h2> : <h1 className="text-title">Edit Sale Detail</h1>}
      <p className="mt-1 text-sm text-muted">{mode === 'add'
        ? 'A new line uses the price in effect on the Sales Date.'
        : 'Changing quantity keeps the recorded unit price. Changing the product uses its price in effect on the Sales Date.'}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3 sm:items-end">
        <div className="min-w-0 sm:col-span-2">
          <label htmlFor="sale-detail-product" className="mb-1 block text-sm font-medium text-ink">Product *</label>
          <select id="sale-detail-product" value={productCode} onChange={(event) => setProductCode(event.target.value)}
            required disabled={saving || products.length === 0} className="form-input">
            <option value="" disabled>Select an eligible Product</option>
            {products.map((product) => <option key={product.productCode} value={product.productCode}>
              {product.productCode}{product.description ? ` · ${product.description}` : ''}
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
      {selected && usesEffectivePrice && <p role="status" className="mt-3 text-sm text-ink">
        Unit price on the Sales Date: <strong className="tabular-nums">{selected.unitPrice === null ? 'Unavailable' : formatMoney(selected.unitPrice)}</strong>
      </p>}
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Link href={`/erp/modules/sales/${encodeURIComponent(transactionNo)}/details`} className="button-secondary">Cancel</Link>
        <Button type="submit" disabled={products.length === 0} pending={saving}>{mode === 'add' ? 'Add Line' : 'Save Changes'}</Button>
      </div>
    </form>
  );
}
