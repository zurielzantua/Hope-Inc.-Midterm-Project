'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { CustomerFormRecord } from '@/lib/customer-mutations-server';
import { FormActions } from '@/app/ui/form-actions';
import { FormField } from '@/app/ui/form-field';
import { Notice } from '@/app/ui/notice';
import { PageHeader } from '@/app/ui/page-header';
import { StatusBadge } from '@/app/ui/status-badge';

type CustomerFormProps = { mode: 'add' | 'edit'; role: string; customer?: CustomerFormRecord };

const LIST_PATH = '/erp/modules/customer';

export function CustomerForm({ mode, role, customer }: CustomerFormProps) {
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
    const details = {
      name: String(form.get('name') ?? ''),
      address: String(form.get('address') ?? ''),
      paymentTerms: String(form.get('paymentTerms') ?? ''),
    };
    const body = isEdit ? details : { customerNo: String(form.get('customerNo') ?? ''), ...details };

    try {
      const response = await fetch(isEdit
        ? `/api/customer/${encodeURIComponent(customer?.customerNo ?? '')}`
        : '/api/customer', {
        method: isEdit ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : 'Customer could not be saved. Try again.');
        return;
      }
      router.replace(`/erp/modules/customer?notice=${mode === 'add' ? 'created' : 'updated'}`);
    } catch {
      setError('Customer could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const title = isEdit ? 'Edit Customer' : 'Add Customer';
  return (
    <>
      <PageHeader
        title={title}
        description={isEdit ? 'Update the customer details. The customer number identifies this record.' : 'Enter the customer details.'}
        breadcrumbs={[{ label: 'Customers', href: LIST_PATH }, { label: isEdit ? `Edit ${customer?.customerNo ?? ''}`.trim() : 'Add Customer' }]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={submit} aria-labelledby="customer-form-heading"
          className="rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
          <h2 id="customer-form-heading" className="text-section text-ink">Customer information</h2>
          <p className="mt-1 text-meta text-muted">Fields marked <span aria-hidden="true" className="text-danger">*</span><span className="sr-only">with an asterisk</span> are required.</p>

          <div ref={errorRef}>
            {error && <Notice tone="error" title="The customer was not saved" focusable className="mt-4">{error}</Notice>}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FormField id="customerNo" label="Cust No." required
              hint={isEdit ? 'The customer number cannot be changed.' : '5 letters or digits, e.g. C0091.'}>
              {(field) => <input {...field} name="customerNo" maxLength={5} minLength={5} pattern="[A-Za-z0-9]{5}" readOnly={isEdit}
                defaultValue={customer?.customerNo ?? ''} placeholder="e.g. C0091" autoComplete="off" className="form-input tabular-nums" />}
            </FormField>
            <FormField id="name" label="Customer Name" required hint="Up to 20 characters.">
              {(field) => <input {...field} name="name" maxLength={20} defaultValue={customer?.name ?? ''} placeholder="Enter customer name" className="form-input" />}
            </FormField>
            <FormField id="address" label="Address" required hint="Up to 50 characters." className="sm:col-span-2">
              {(field) => <input {...field} name="address" maxLength={50} defaultValue={customer?.address ?? ''} placeholder="Street, city, region" className="form-input" />}
            </FormField>
            <FormField id="paymentTerms" label="Pay Terms" required>
              {(field) => (
                <select {...field} name="paymentTerms" defaultValue={customer?.paymentTerms ?? ''} className="form-input">
                  <option value="" disabled>Select pay terms</option>
                  <option value="COD">COD</option>
                  <option value="30D">30D</option>
                  <option value="45D">45D</option>
                </select>
              )}
            </FormField>
          </div>

          {isEdit && isManager && customer && (
            <section aria-label="Customer status" className="mt-5 rounded-control border border-line bg-subtle p-4">
              <h3 className="text-meta font-semibold uppercase tracking-wide text-muted">Status / Stamp (system generated)</h3>
              <p className="mt-2"><StatusBadge status={customer.status === 'inactive' ? 'Inactive' : 'Active'} /></p>
              <p className="mt-2 text-meta text-muted">{customer.stamp || '—'}</p>
            </section>
          )}

          <FormActions cancelHref={LIST_PATH} submitLabel={isEdit ? 'Save Customer' : 'Add Customer'} pending={saving} />
        </form>

        <aside aria-labelledby="customer-rules-heading" className="rounded-panel border border-line bg-surface p-4 text-sm sm:p-5">
          <h2 id="customer-rules-heading" className="text-sm font-semibold text-ink">Rights &amp; validation</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
            <li>This form is available only when the matching Customer action right is assigned.</li>
            <li>Customer number is unique and cannot be changed after creation.</li>
            <li>Status and Stamp are generated by the system and cannot be edited here.</li>
            <li>Available pay terms: COD, 30D, 45D.</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
