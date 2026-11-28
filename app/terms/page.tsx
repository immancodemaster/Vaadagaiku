import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { H2, List } from '@/components/LegalPage';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = { title: 'Terms of Service – Vaadagaiku' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms apply to {BUSINESS.brand} ({BUSINESS.website}), run by {BUSINESS.legalName}, {BUSINESS.address}
        (&quot;we&quot;, &quot;us&quot;). By signing in or using the service you agree to these terms.
      </p>

      <H2>1. What Vaadagaiku is</H2>
      <p>
        Vaadagaiku is an online listing platform. Owners list houses and shops for rent in {BUSINESS.serviceAreas}.
        Tenants find them and contact owners directly. We are not a real estate broker or agent. We do not own, manage
        or rent out any property, and we are not a party to any rental agreement between owners and tenants.
      </p>

      <H2>2. Accounts</H2>
      <List items={[
        'You sign in with your mobile number and a one-time password (OTP).',
        'You must be 18 or older and give your real name.',
        'One account per person. Keep access to your phone secure. Activity on your account is your responsibility.',
      ]} />

      <H2>3. Owners (listing a property)</H2>
      <List items={[
        'Listing is free.',
        'You must be the owner of the property or authorised by the owner to rent it.',
        'Listing details (rent, location, video) must be true and current. Mark the property as occupied once rented.',
        'When you list, you agree that your phone number and property address can be shown to tenants who hold a Tenant Pass. You can remove a listing at any time, and your contact is then no longer shown.',
        'No fake, duplicate, misleading or illegal listings. We may verify, hide or remove any listing.',
      ]} />

      <H2>4. Tenants (Tenant Pass)</H2>
      <List items={[
        'Browsing listings is free.',
        `The Tenant Pass costs ₹${PASS_PRICE_INR} and shows owner contact details for up to ${PASS_CONTACTS} listings within ${PASS_DAYS} days.`,
        'Use owner contacts only to ask about renting that property. Do not share, sell or misuse them, and do not spam or harass owners.',
        <>Refunds follow our <Link href="/refund" className="text-orange-600 underline">Refund &amp; Delivery Policy</Link>.</>,
      ]} />

      <H2>5. Your own checks before renting</H2>
      <p>
        Always visit the property, meet the owner and check ownership documents before you pay any advance or sign
        an agreement. A &quot;Verified&quot; badge means we checked the listing details. It is not a guarantee about
        the property or the owner. Never pay money to anyone before seeing the property.
      </p>

      <H2>6. Not allowed</H2>
      <List items={[
        'Brokers posing as owners, or charging tenants a brokerage through the platform.',
        'Collecting other users’ details with bots or scrapers.',
        'Trying to get around the Tenant Pass or break the security of the service.',
        'Discriminatory, abusive or unlawful content.',
      ]} />
      <p>We may suspend accounts that break these rules.</p>

      <H2>7. Liability</H2>
      <p>
        We provide the platform &quot;as is&quot;. To the extent the law allows, we are not responsible for any
        dispute, loss or damage arising from a rental deal, a visit, or a payment made outside Vaadagaiku. Our total
        liability to you is limited to the amount you paid us in the last 3 months.
      </p>

      <H2>8. Changes and law</H2>
      <p>
        We may update these terms and will show the new date on this page. These terms follow the laws of India.
        Courts in Thanjavur, Tamil Nadu have jurisdiction.
      </p>

      <H2>9. Contact</H2>
      <p>
        {BUSINESS.legalName}, {BUSINESS.address} · {BUSINESS.email} · {BUSINESS.phone}
      </p>
    </LegalPage>
  );
}
