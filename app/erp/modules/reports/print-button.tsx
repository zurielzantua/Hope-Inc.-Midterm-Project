'use client';

import { FilePdf, Printer } from '@phosphor-icons/react';

/**
 * Guide section 3.7: every report offers Print and Save as PDF. Browsers save PDFs through the print
 * dialog, so both actions open it; the document title is set so the saved PDF gets a useful file name.
 * The ERP sidebar, header, criteria form and these controls are hidden by print styles (print:hidden).
 */
export function ReportPrintActions({ title }: { title: string }) {
  function openPrintDialog() {
    const previousTitle = document.title;
    document.title = `${title} - ${new Date().toISOString().slice(0, 10)}`;
    window.addEventListener('afterprint', () => { document.title = previousTitle; }, { once: true });
    window.print();
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end print:hidden">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={openPrintDialog} className="button-secondary">
          <Printer size={16} aria-hidden="true" />Print</button>
        <button type="button" onClick={openPrintDialog} className="button-primary"
          aria-describedby="report-pdf-hint">
          <FilePdf size={16} aria-hidden="true" />Save as PDF</button>
      </div>
      <p id="report-pdf-hint" className="text-meta text-muted">In the print dialog, choose &ldquo;Save as PDF&rdquo; as the destination.</p>
    </div>
  );
}
