import type { Metadata } from 'next';
import LegalPage, { H2, List } from '@/components/LegalPage';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = { title: 'Privacy Policy – Vaadagaiku' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what personal data {BUSINESS.brand} ({BUSINESS.legalName}) collects, why, and your rights
        under India&apos;s Digital Personal Data Protection Act, 2023.
      </p>

      <H2>What we collect</H2>
      <List items={[
        <><b>Account:</b> your name, mobile number and role (owner or tenant).</>,
        <><b>Owners:</b> property details, video, rent, address, the phone number for the listing and, if you share it, map location.</>,
        <><b>Tenants:</b> listings you save, like or unlock, and your Tenant Pass purchases.</>,
        <><b>Payments:</b> order ID, amount and status from our payment partner. Your card, UPI PIN and bank details go only to the payment partner. We never see or store them.</>,
        <><b>Technical:</b> basic device and usage logs needed to keep the service secure.</>,
      ]} />

      <H2>Why we use it</H2>
      <List items={[
        'To sign you in with an OTP and run your account.',
        'To show listings, and to show an owner’s contact to tenants who hold a Tenant Pass.',
        'To process payments, refunds and support requests.',
        'To prevent fraud, fake listings and misuse.',
      ]} />
      <p>We do not sell your personal data, and we do not share it for advertising.</p>

      <H2>How owner contacts are shared</H2>
      <p>
        When owners list a property, they agree that their phone number and property address can be shown to tenants
        with a Tenant Pass. Logged-out visitors and tenants without a pass cannot see them. Each tenant sees only the
        contacts they unlock. An owner can delete a listing at any time to stop sharing.
      </p>

      <H2>Who processes data for us</H2>
      <List items={[
        'Google Firebase: sign-in, database and file storage.',
        'Our payment gateway partner: payment processing.',
        'SMS providers through Firebase: OTP delivery.',
      ]} />
      <p>We may also share data when the law requires it.</p>

      <H2>How long we keep it</H2>
      <p>
        We keep account and listing data while your account is active. Payment records are kept as long as tax and
        accounting laws require. After you delete your account, we remove or anonymise the rest within 30 days.
      </p>

      <H2>Your rights</H2>
      <p>
        You can ask to see, correct or delete your personal data, or withdraw consent for an owner contact being
        shown. Email {BUSINESS.email} or call {BUSINESS.phone} and tell us your registered mobile number.
      </p>

      <H2>Grievance officer</H2>
      <p>
        {BUSINESS.grievanceOfficer} · {BUSINESS.email} · {BUSINESS.address}. We reply within 7 days. If you are not
        satisfied, you can complain to the Data Protection Board of India.
      </p>

      <H2>Changes</H2>
      <p>We will post any change on this page with a new date.</p>
    </LegalPage>
  );
}
