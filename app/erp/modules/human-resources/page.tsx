import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Guide §3.5: the Human Resources module opens on its Employees tab
// (tab order Employees / Jobs / Departments). Access checks run on the target page.
export default function HumanResourcesPage() {
  redirect('/erp/modules/human-resources/employees');
}
