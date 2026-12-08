import type { ReactNode } from 'react';
import { WarningCircle } from '@phosphor-icons/react/dist/ssr';

export type FieldControlProps = {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  required?: boolean;
};

/**
 * Label + control + hint + inline error (DESIGN.md §7). The control receives the
 * id, aria-describedby (hint and error ids), aria-invalid and required through the
 * render prop:
 *
 *   <FormField id="name" label="Customer Name" required hint="Up to 20 characters" error={errors.name}>
 *     {(field) => <input {...field} name="name" className="form-input" />}
 *   </FormField>
 */
export function FormField({ id, label, required = false, hint, error, className = '', children }: {
  id: string;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: (field: FieldControlProps) => ReactNode;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}{required && <span aria-hidden="true" className="text-danger"> *</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, required })}
      {hint && <p id={hintId} className="mt-1 text-meta text-muted">{hint}</p>}
      {error && (
        <p id={errorId} className="mt-1 flex items-center gap-1 text-meta font-medium text-danger">
          <WarningCircle size={16} aria-hidden="true" className="shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
