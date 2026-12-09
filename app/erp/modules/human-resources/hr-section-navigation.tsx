import Link from 'next/link';
import { Briefcase, Buildings, User } from '@phosphor-icons/react/dist/ssr';

/**
 * Human Resources section tabs (guide §3.5): Employees / Jobs / Departments, in that order.
 * The current section is marked with aria-current, weight and an underline (not colour alone).
 */
export function HrSectionNavigation({ current }: { current: 'employees' | 'jobs' | 'departments' }) {
  const tabs = [
    { id: 'employees', href: '/erp/modules/human-resources/employees', label: 'Employees', icon: User },
    { id: 'jobs', href: '/erp/modules/human-resources/jobs', label: 'Jobs', icon: Briefcase },
    { id: 'departments', href: '/erp/modules/human-resources/departments', label: 'Departments', icon: Buildings },
  ] as const;

  return (
    <nav aria-label="Human Resources sections" className="-mt-1 overflow-x-auto border-b border-line print:hidden">
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = tab.id === current;
          const Icon = tab.icon;
          return (
            <li key={tab.id}>
              <Link href={tab.href} aria-current={active ? 'page' : undefined}
                className={`-mb-px inline-flex min-h-10 items-center gap-2 rounded-t-control border-b-2 px-3 text-sm transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                  active ? 'border-primary font-semibold text-ink' : 'border-transparent font-medium text-muted hover:border-line-strong hover:text-ink'}`}>
                <Icon size={16} aria-hidden="true" className={active ? 'text-primary' : ''} />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
