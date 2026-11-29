'use client';

export function ReportPrintButton() {
  return <button type="button" onClick={() => window.print()} className="button-secondary print:hidden">Print / Save as PDF</button>;
}
