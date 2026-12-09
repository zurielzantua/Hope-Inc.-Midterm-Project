import type { Metadata } from 'next';
import { AuthPanel } from '../auth-panel';
import { FirstPasswordForm } from './first-password-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Set your first password | Hope, Inc.',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function SetPasswordPage() {
  return (
    <AuthPanel><FirstPasswordForm /></AuthPanel>
  );
}
