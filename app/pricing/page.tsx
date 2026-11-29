import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { H2, List } from '@/components/LegalPage';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = { title: 'Pricing – Vaadagaiku' };

export default function PricingPage() {
  return (
    <LegalPage title="Pricing">
      <p>
        {BUSINESS.brand} is a rental listing platform for houses and shops in {BUSINESS.serviceAreas}.
        House and shop owners list for free. Tenants buy a Tenant Pass to contact owners directly, with no broker.
      </p>

      <div className="grid sm:grid-cols-2 gap-4 not-prose pt-2">
        <div className="rounded-2xl border border-gray-200 p-5">
          <div className="text-sm font-semibold text-gray-500">For owners</div>
          <div className="text-3xl font-bold text-gray-900 mt-1">Free</div>
          <List items={[
            'List houses and shops with a walkthrough video',
            'Mark as available or occupied any time',
            'Your phone number is shown only to tenants with a Tenant Pass, and only if you allow it when listing',
          ]} />
        </div>
        <div className="rounded-2xl border-2 border-orange-400 p-5">
          <div className="text-sm font-semibold text-orange-600">For tenants · Tenant Pass</div>
          <div className="text-3xl font-bold text-gray-900 mt-1">₹{PASS_PRICE_INR} <span className="text-base font-medium text-gray-500">one-time</span></div>
          <List items={[
            `Owner phone number and full address for up to ${PASS_CONTACTS} listings`,
            `Valid for ${PASS_DAYS} days from purchase`,
            'Listings you open stay open after the pass ends',
            'Browse all listings free, without a pass',
            'Activated instantly after payment',
          ]} />
        </div>
      </div>

      <H2>Good to know</H2>
      <List items={[
        'Prices are in Indian Rupees and include all applicable taxes.',
        'The Tenant Pass is a one-time purchase. It does not renew automatically.',
        'Payments are processed securely by our payment partner. We never see or store your card or UPI PIN.',
        <>Refund rules: see the <Link href="/refund" className="text-orange-600 underline">Refund &amp; Delivery Policy</Link>.</>,
      ]} />
    </LegalPage>
  );
}
