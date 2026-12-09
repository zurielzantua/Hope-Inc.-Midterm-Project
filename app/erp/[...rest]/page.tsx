import { notFound } from 'next/navigation';

// Any /erp address with no matching page (a mistyped module or record URL) would otherwise
// fall through to the plain Next.js 404. Calling notFound() here renders app/erp/not-found.tsx,
// the same friendly ERP page used when an account cannot open a module.
export default function UnknownErpPage(): never {
  notFound();
}
