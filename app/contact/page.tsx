import type { Metadata } from 'next';
import LegalPage, { H2 } from '@/components/LegalPage';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = { title: 'Contact Us – Vaadagaiku' };

export default function ContactPage() {
  return (
    <LegalPage title="Contact Us">
      <p>Questions about a listing, a payment or a refund? Reach us here.</p>

      <div className="rounded-2xl border border-gray-200 p-5 space-y-2">
        <div><span className="text-gray-500">Business name:</span> <b>{BUSINESS.legalName}</b></div>
        <div><span className="text-gray-500">Brand:</span> {BUSINESS.brand}</div>
        <div><span className="text-gray-500">Udyam (MSME) No.:</span> {BUSINESS.udyamNumber}</div>
        <div><span className="text-gray-500">Address:</span> {BUSINESS.address}</div>
        <div><span className="text-gray-500">Email:</span> {BUSINESS.email}</div>
        <div><span className="text-gray-500">Phone:</span> {BUSINESS.phone}</div>
        <div><span className="text-gray-500">Support hours:</span> {BUSINESS.supportHours}</div>
      </div>

      <H2>Payment or refund issues</H2>
      <p>
        Share your registered mobile number and the payment date. We reply within 2 working days.
      </p>

      <H2>Report a listing</H2>
      <p>
        If a listing is fake, already rented, or posted by a broker, email us with the listing title and location.
        We check and remove it if needed.
      </p>
    </LegalPage>
  );
}
