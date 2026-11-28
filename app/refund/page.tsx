import type { Metadata } from 'next';
import LegalPage, { H2, List } from '@/components/LegalPage';
import { PASS_CONTACTS, PASS_DAYS, PASS_PRICE_INR } from '@/lib/pass-config';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = { title: 'Refund & Delivery Policy – Vaadagaiku' };

export default function RefundPage() {
  return (
    <LegalPage title="Refund, Cancellation & Delivery Policy">
      <H2>What you buy</H2>
      <p>
        The Tenant Pass (₹{PASS_PRICE_INR}) is a digital service. It lets you see the phone number and address of
        up to {PASS_CONTACTS} property owners on {BUSINESS.brand} for {PASS_DAYS} days. Nothing physical is shipped.
      </p>

      <H2>Delivery</H2>
      <List items={[
        'The pass is activated instantly in your account after successful payment.',
        'If a UPI or bank payment is still processing, activation can take up to 30 minutes.',
        'If money was deducted but the pass is not active after 30 minutes, contact us. We will activate it or refund you in full.',
      ]} />

      <H2>When you get a full refund</H2>
      <List items={[
        'Money was deducted but the pass was not activated (failed or duplicate payment).',
        'You were charged twice for the same purchase.',
        `You bought a pass and did not open any owner contact with it. Ask within ${PASS_DAYS} days of purchase.`,
        'An owner contact you opened was wrong or unreachable (wrong number, or the property was already rented and still shown as available). We return that contact to your pass. If you used no other contact, we refund the pass instead.',
      ]} />

      <H2>When we cannot refund</H2>
      <List items={[
        'You opened an owner contact and the details were correct, but you decided not to rent the property.',
        'The pass expired after use.',
        'The owner and you could not agree on rent, advance or other terms. We are a listing platform. We are not a party to your rental agreement.',
      ]} />

      <H2>Cancellation</H2>
      <p>
        The pass is a one-time purchase with no subscription and no auto-renewal, so there is nothing to cancel.
        You can ask for a refund under the rules above.
      </p>

      <H2>How to ask for a refund</H2>
      <p>
        Email <b>{BUSINESS.email}</b> or call <b>{BUSINESS.phone}</b> ({BUSINESS.supportHours}) with your registered
        mobile number, the payment date and, if relevant, which listing had the problem. We reply within 2 working days.
        Approved refunds are sent to the original payment method within 5–7 working days.
      </p>
    </LegalPage>
  );
}
