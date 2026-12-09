import type { Metadata } from 'next';
import { AuthPanel } from '../auth-panel';
import { ResetPasswordForm } from './reset-password-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Reset password | Hope, Inc.',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthPanel><ResetPasswordForm /></AuthPanel>
  );
}
