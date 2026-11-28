// Business details shown on the policy pages. Payment gateways (Cashfree etc.)
// check that these match your PAN / Udyam / bank KYC — fill them before applying.
// TODO(owner): replace every "TODO" value with the real details.
export const BUSINESS = {
  brand: 'Vaadagaiku (வாடகைக்கு)',
  legalName: 'TODO: Name exactly as on PAN / Udyam',
  address: 'TODO: Full postal address, Thanjavur, Tamil Nadu – PIN',
  email: 'TODO: support@your-domain',
  phone: 'TODO: +91 XXXXX XXXXX',
  supportHours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  grievanceOfficer: 'TODO: Grievance officer name',
  website: process.env.NEXT_PUBLIC_APP_URL || 'https://vaadagaiku.in',
  serviceAreas: 'Thanjavur, Kumbakonam and Thiruvarur',
  lastUpdated: '28 November 2026',
};
