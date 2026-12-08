import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'link';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'button-primary',
  secondary: 'button-secondary',
  tertiary: 'button-tertiary',
  danger: 'button-danger',
  link: 'button-link',
};

/** Class names for a button variant, for elements that cannot use <Button>/<LinkButton>. */
export function buttonClass(variant: ButtonVariant = 'primary', extra = '') {
  return extra ? `${VARIANT_CLASS[variant]} ${extra}` : VARIANT_CLASS[variant];
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: ReactNode;
  /** Shows the pending label, disables the button and sets aria-busy. */
  pending?: boolean;
  pendingLabel?: string;
};

/** Native <button> in one of the design-system variants (DESIGN.md §6). Server-safe. */
export function Button({ variant = 'primary', icon, pending = false, pendingLabel = 'Saving…', className = '', type = 'button', disabled, children, ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || pending} aria-busy={pending || undefined} className={buttonClass(variant, className)} {...rest}>
      {icon}
      {pending ? pendingLabel : children}
    </button>
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; icon?: ReactNode };

/** next/link styled as a button, for navigation actions such as "Add Customer" or "Cancel". */
export function LinkButton({ variant = 'primary', icon, className = '', children, ...rest }: LinkButtonProps) {
  return (
    <Link className={buttonClass(variant, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
