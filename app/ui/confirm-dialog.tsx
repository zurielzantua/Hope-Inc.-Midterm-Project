'use client';

import { useEffect, useId, useRef } from 'react';

/**
 * Accessible confirmation for consequential actions (Delete, Restore, Block).
 * Uses the native modal <dialog>: the page behind is inert, Escape cancels,
 * focus starts on Cancel and returns to the element that opened it.
 * Mount it only while needed (`{confirming && <ConfirmDialog open … />}`) in long lists.
 */
export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = 'Cancel', tone = 'danger', onConfirm, onCancel }: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const messageId = useId();

  // Opening stores the trigger and focuses Cancel; closing (or unmounting) returns focus to the trigger.
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      returnTo.current?.focus?.();
    };
  }, [open]);

  // Escape fires "cancel": keep React in control of closing.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    function cancel(event: Event) { event.preventDefault(); onCancel(); }
    dialog.addEventListener('cancel', cancel);
    return () => dialog.removeEventListener('cancel', cancel);
  }, [onCancel]);

  return (
    <dialog ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}
      className="max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto whitespace-normal rounded-panel border border-line bg-surface p-0 text-left text-sm font-normal text-ink shadow-overlay backdrop:bg-nav/50">
      <div className="p-5">
        <h2 id={titleId} className="text-section text-ink">{title}</h2>
        <p id={messageId} className="mt-2 whitespace-pre-line text-sm text-muted">{message}</p>
      </div>
      <div className="flex flex-col gap-2 border-t border-line bg-subtle px-5 py-3 sm:flex-row sm:justify-end">
        <button ref={cancelRef} type="button" className="button-secondary" onClick={onCancel}>{cancelLabel}</button>
        <button type="button" className={tone === 'danger' ? 'button-danger' : 'button-primary'} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
