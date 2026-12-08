import type { ReactNode } from 'react';
import { Breadcrumbs, type Crumb } from './breadcrumbs';

/**
 * Page title block: breadcrumbs (nested pages), one h1, a short description and
 * the page's primary action. Actions wrap under the title on small screens.
 */
export function PageHeader({ title, description, breadcrumbs = [], actions, children }: {
  title: string;
  description?: ReactNode;
  breadcrumbs?: readonly Crumb[];
  /** Primary (and at most one secondary) action, e.g. <LinkButton href=...>Add Customer</LinkButton>. */
  actions?: ReactNode;
  /** Optional content under the title row, such as a page-level Notice. */
  children?: ReactNode;
}) {
  return (
    <header className="space-y-3">
      <Breadcrumbs items={breadcrumbs} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-3xl flex-[1_1_20rem]">
          <h1 className="text-title text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 print:hidden">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
