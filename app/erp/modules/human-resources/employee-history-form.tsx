'use client';

import { useState, type FormEvent } from 'react';
import { FormActions, Notice, PageHeader } from '@/app/ui';
import { useRouter } from 'next/navigation';
import type { HistoryDepartmentOption, HistoryEmployee, HistoryJobOption, JobHistoryEditRecord } from '@/lib/job-history';

type EmployeeHistoryFormProps = {
  mode: 'add' | 'edit';
  employee: HistoryEmployee;
  jobs: HistoryJobOption[];
  departments: HistoryDepartmentOption[];
  history?: JobHistoryEditRecord;
  historyKey?: { jobCode: string; effectiveDate: string };
  canViewHistory: boolean;
};

export function EmployeeHistoryForm({ mode, employee, jobs, departments, history, historyKey, canViewHistory }: EmployeeHistoryFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isEdit = mode === 'edit';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const body = {
      jobCode: String(form.get('jobCode') ?? ''),
      departmentCode: String(form.get('departmentCode') ?? ''),
      effectiveDate: String(form.get('effectiveDate') ?? ''),
      ...(!isEdit || canViewHistory ? { salary: String(form.get('salary') ?? '') } : {}),
    };

    try {
      const response = await fetch(isEdit
        ? `/api/employee/${encodeURIComponent(employee.employeeNo)}/history/${encodeURIComponent(historyKey?.jobCode ?? '')}/${encodeURIComponent(historyKey?.effectiveDate ?? '')}`
        : `/api/employee/${encodeURIComponent(employee.employeeNo)}/history`, {
        method: isEdit ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : typeof result?.error === 'string'
          ? result.error : 'Job History could not be saved. Try again.');
        return;
      }
      if (canViewHistory) {
        router.replace(`/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history?notice=${isEdit ? 'updated' : 'created'}`);
      } else {
        router.replace(`/erp/modules/human-resources/employees?notice=history-${isEdit ? 'updated' : 'created'}`);
      }
    } catch {
      setError('Job History could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const jobOptions = history && !jobs.some(({ jobCode }) => jobCode === history.jobCode)
    ? [{ jobCode: history.jobCode, description: 'Existing assignment' }, ...jobs]
    : jobs;
  const departmentOptions = history?.departmentCode && !departments.some(({ departmentCode }) => departmentCode === history.departmentCode)
    ? [{ departmentCode: history.departmentCode, name: 'Existing department' }, ...departments]
    : departments;
  const cancelHref = canViewHistory
    ? `/erp/modules/human-resources/employees/${encodeURIComponent(employee.employeeNo)}/history`
    : '/erp/modules/human-resources/employees';

  return (
    <form onSubmit={submit} aria-busy={saving} className="min-w-0 rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
      <PageHeader title={isEdit ? 'Edit Job History' : 'Add Job History'}
        description={`Employee ${employee.employeeNo} · ${[employee.firstName, employee.lastName].filter(Boolean).join(' ')}`}
        breadcrumbs={[{ label: canViewHistory ? 'Job History' : 'Employees', href: cancelHref }, { label: isEdit ? 'Edit Entry' : 'Add Entry' }]} />

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="history-employee-no" className="mb-1 block text-sm font-medium text-ink">Employee No.</label>
          <input id="history-employee-no" type="text" value={employee.employeeNo} readOnly aria-readonly="true"
            className="form-input bg-cloud text-muted" />
        </div>
        <div>
          <label htmlFor="history-effective-date" className="mb-1 block text-sm font-medium text-ink">Effective Date *</label>
          <input id="history-effective-date" name="effectiveDate" type="date" required
            defaultValue={history?.effectiveDate ?? ''} className="form-input" />
        </div>
        {(!isEdit || canViewHistory) ? (
          <div>
            <label htmlFor="history-salary" className="mb-1 block text-sm font-medium text-ink">Salary *</label>
            <input id="history-salary" name="salary" type="number" min="0" step="0.01" required
              defaultValue={history?.salary ?? ''} className="form-input" />
          </div>
        ) : (
          <p role="note" className="self-end rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">
            Salary is not displayed without View Job History; saving these changes leaves it unchanged.
          </p>
        )}
        <div>
          <label htmlFor="history-job" className="mb-1 block text-sm font-medium text-ink">Job *</label>
          <select id="history-job" name="jobCode" required defaultValue={history?.jobCode ?? ''} className="form-input">
            <option value="" disabled>Select a job</option>
            {jobOptions.map((job) => <option key={job.jobCode} value={job.jobCode}>{job.jobCode}{job.description ? ` · ${job.description}` : ''}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="history-department" className="mb-1 block text-sm font-medium text-ink">Department *</label>
          <select id="history-department" name="departmentCode" required defaultValue={history?.departmentCode ?? ''} className="form-input">
            <option value="" disabled>Select a department</option>
            {departmentOptions.map((department) => <option key={department.departmentCode} value={department.departmentCode}>
              {department.departmentCode}{department.name ? ` · ${department.name}` : ''}
            </option>)}
          </select>
        </div>
      </div>

      {isEdit && history?.recordStatus && (
        <p className="mt-4 rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">
          Record Status: {history.recordStatus === 'inactive' ? 'Inactive' : 'Active'} · Stamp: {history.stamp || '—'}
        </p>
      )}
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <FormActions cancelHref={cancelHref} submitLabel={isEdit ? 'Save History' : 'Add History'} pending={saving} />
    </form>
  );
}
