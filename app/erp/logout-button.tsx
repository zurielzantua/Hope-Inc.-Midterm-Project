'use client';
import { useState } from 'react';
import { SignOut } from '@phosphor-icons/react';

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function logout() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      window.location.assign('/');
    } catch { setError('Unable to sign out. Please try again.'); setBusy(false); }
  }
  return (
    <div className="relative shrink-0">
      <button type="button" className="button-secondary min-h-10 px-3" disabled={busy} aria-busy={busy} onClick={logout} title="Sign out">
        <SignOut size={16} aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{busy ? 'Signing out…' : 'Sign out'}</span>
      </button>
      {error && <p role="alert" className="absolute right-0 top-full mt-1 w-56 rounded-control border border-danger/30 bg-danger-tint px-3 py-2 text-xs text-danger shadow-overlay">{error}</p>}
    </div>
  );
}
