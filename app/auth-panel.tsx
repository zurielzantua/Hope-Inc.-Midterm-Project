import type { ReactNode } from 'react';

/** Shared public page frame for password recovery and invitation flows. */
export function AuthPanel({ children }: { children: ReactNode }) {
  return (
    <main className="app-backdrop grid min-h-screen place-items-center px-4 py-8 text-ink">
      <section className="w-full max-w-lg rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
        <header className="border-b border-line pb-3">
          <p className="font-semibold">HOPE ERP</p>
          <p className="text-meta text-muted">Account access</p>
        </header>
        {children}
      </section>
    </main>
  );
}
