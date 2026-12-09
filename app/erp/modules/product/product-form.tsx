'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { ProductFormRecord } from '@/lib/product-mutations-server';
import { FormActions } from '@/app/ui/form-actions';
import { FormField } from '@/app/ui/form-field';
import { Notice } from '@/app/ui/notice';
import { PageHeader } from '@/app/ui/page-header';
import { StatusBadge } from '@/app/ui/status-badge';

type ProductFormProps = { mode: 'add' | 'edit'; role: string; product?: ProductFormRecord };

const LIST_PATH = '/erp/modules/product';

export function ProductForm({ mode, role, product }: ProductFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  const isEdit = mode === 'edit';
  const isManager = role === 'admin' || role === 'superadmin';

  // Failed submit: move focus to the error so keyboard and screen-reader users find it.
  useEffect(() => {
    if (error) errorRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const details = { description: String(form.get('description') ?? ''), unit: String(form.get('unit') ?? '') };
    const body = isEdit ? details : { productCode: String(form.get('productCode') ?? ''), ...details };

    try {
      const response = await fetch(isEdit
        ? `/api/product/${encodeURIComponent(product?.productCode ?? '')}`
        : '/api/product', {
        method: isEdit ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : 'Product could not be saved. Try again.');
        return;
      }
      router.replace(`/erp/modules/product?notice=${mode === 'add' ? 'created' : 'updated'}`);
    } catch {
      setError('Product could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit Product' : 'Add Product'}
        description={isEdit ? 'Update the product details. Product Code identifies this record.' : 'Enter the product details. Set its price afterwards from the Prices page.'}
        breadcrumbs={[{ label: 'Products', href: LIST_PATH }, { label: isEdit ? `Edit ${product?.productCode ?? ''}`.trim() : 'Add Product' }]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={submit} aria-labelledby="product-form-heading"
          className="rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
          <h2 id="product-form-heading" className="text-section text-ink">Product information</h2>
          <p className="mt-1 text-meta text-muted">Fields marked <span aria-hidden="true" className="text-danger">*</span><span className="sr-only">with an asterisk</span> are required.</p>

          <div ref={errorRef}>
            {error && <Notice tone="error" title="The product was not saved" focusable className="mt-4">{error}</Notice>}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FormField id="productCode" label="Product Code" required
              hint={isEdit ? 'The product code cannot be changed.' : '6 letters or digits, e.g. AD0042.'}>
              {(field) => <input {...field} name="productCode" maxLength={6} minLength={6} pattern="[A-Za-z0-9]{6}" readOnly={isEdit}
                defaultValue={product?.productCode ?? ''} placeholder="e.g. AD0042" autoComplete="off" className="form-input tabular-nums" />}
            </FormField>
            <FormField id="description" label="Description" required hint="Up to 30 characters.">
              {(field) => <input {...field} name="description" maxLength={30} defaultValue={product?.description ?? ''} placeholder="Enter product description" className="form-input" />}
            </FormField>
            <FormField id="unit" label="Unit" required hint="pc, ea, mtr, pkg or ltr.">
              {(field) => (
                <select {...field} name="unit" defaultValue={product?.unit ?? ''} className="form-input">
                  <option value="" disabled>Select unit</option>
                  <option value="pc">pc</option>
                  <option value="ea">ea</option>
                  <option value="mtr">mtr</option>
                  <option value="pkg">pkg</option>
                  <option value="ltr">ltr</option>
                </select>
              )}
            </FormField>
          </div>

          {isEdit && isManager && product && (
            <section aria-label="Product status and stamp" className="mt-5 rounded-control border border-line bg-subtle p-4">
              <h3 className="text-meta font-semibold uppercase tracking-wide text-muted">Status / Stamp (system generated)</h3>
              <p className="mt-2"><StatusBadge status={product.status === 'inactive' ? 'Inactive' : 'Active'} /></p>
              <p className="mt-2 text-meta text-muted">{product.stamp || '—'}</p>
            </section>
          )}

          <FormActions cancelHref={LIST_PATH} submitLabel="Save Product" pending={saving} />
        </form>

        <aside aria-labelledby="product-rules-heading" className="rounded-panel border border-line bg-surface p-4 text-sm sm:p-5">
          <h2 id="product-rules-heading" className="text-sm font-semibold text-ink">Rights &amp; validation</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
            <li>This form is available only when the matching Product action right is assigned.</li>
            <li>Product Code is unique and cannot be changed after creation.</li>
            <li>Status and Stamp are generated by the system and are read-only.</li>
            <li>Allowed units: pc, ea, mtr, pkg, ltr.</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
