import Link from 'next/link';

export function HrSectionNavigation({ current }: { current: 'employees' | 'jobs' | 'departments' }) {
  const tabs = [
    { id: 'employees', href: '/erp/modules/human-resources/employees', label: 'Employees' },
    { id: 'jobs', href: '/erp/modules/human-resources/jobs', label: 'Jobs' },
    { id: 'departments', href: '/erp/modules/human-resources/departments', label: 'Departments' },
  ] as const;

  return (
    <nav aria-label="Human Resources sections" className="flex flex-wrap gap-2 border-b border-line">
      {tabs.map((tab) => {
        const active = tab.id === current;
        return (
          <Link key={tab.id} href={tab.href} aria-current={active ? 'page' : undefined}
            className={`inline-flex min-h-10 items-center rounded-t-md px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal ${active ? 'border-b-2 border-teal text-navy' : 'text-muted hover:text-teal'}`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
