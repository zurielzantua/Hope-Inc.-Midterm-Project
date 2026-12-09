import type { Metadata } from 'next';
import { AuthPanel } from '../auth-panel';
import { ForgotPasswordForm } from './forgot-password-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Forgot password | Hope, Inc.',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthPanel><ForgotPasswordForm /></AuthPanel>
  );
}
