import Link from 'next/link';
import { BUSINESS } from '@/lib/business';

export const LEGAL_LINKS = [
  { href: '/pricing', label: 'Pricing' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/refund', label: 'Refund & Delivery' },
  { href: '/contact', label: 'Contact' },
];

export function LegalFooter() {
  return (
    <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-gray-400">
      {LEGAL_LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-orange-500 underline-offset-2 hover:underline">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Public, no-login page shell for pricing and policy pages. */
export default function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-orange-500">வாடகைக்கு</Link>
          <Link href="/login" className="text-sm font-semibold text-orange-600">Sign in</Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-5 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">{title}</h1>
        <p className="text-xs text-gray-400 mb-6">Last updated: {BUSINESS.lastUpdated}</p>
        <div className="legal-content text-gray-700 text-[15px] leading-relaxed space-y-4">{children}</div>
      </main>
      <footer className="border-t border-gray-100 py-6 px-5 space-y-2">
        <LegalFooter />
        <p className="text-center text-xs text-gray-400">
          © 2026 {BUSINESS.legalName} · {BUSINESS.brand}
        </p>
      </footer>
    </div>
  );
}

export function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-semibold text-gray-900 pt-2">{children}</h2>;
}

export function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1">
      {items.map((it, i) => <li key={i}>{it}</li>)}
    </ul>
  );
}
