import type { ReactNode } from 'react';
import { Button, LinkButton } from './button';

/**
 * Form footer: Cancel (secondary link) then the submit button (primary). While
 * `pending` the submit button is disabled, aria-busy and reads "Saving…".
 */
export function FormActions({ cancelHref, cancelLabel = 'Cancel', submitLabel, pending = false, pendingLabel = 'Saving…', children }: {
  cancelHref?: string;
  cancelLabel?: string;
  submitLabel: string;
  pending?: boolean;
  pendingLabel?: string;
  /** Optional note on the left, e.g. "Fields marked * are required." */
  children?: ReactNode;
}) {
  return (
    <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-meta text-muted">{children}</div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        {cancelHref && <LinkButton href={cancelHref} variant="secondary">{cancelLabel}</LinkButton>}
        <Button type="submit" pending={pending} pendingLabel={pendingLabel}>{submitLabel}</Button>
      </div>
    </div>
  );
}
