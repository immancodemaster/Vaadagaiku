// Business details shown on the policy pages. Payment gateways (Cashfree etc.)
// check that these match your PAN / Udyam / bank KYC — fill them before applying.
// TODO(owner): replace every "TODO" value with the real details.
export const BUSINESS = {
  brand: 'Vaadagaiku (வாடகைக்கு)',
  // Proprietorship: legal name = proprietor (as on PAN) + Udyam enterprise name.
  legalName: 'S Immanuvel (Proprietor), SIA Digital Solution',
  address: '15, Sengamala Nachi Amman Kovil Street, Rajappa Nagar, MC Road, Thanjavur, Tamil Nadu – 613007',
  email: 'TODO: support@your-domain',
  phone: 'TODO: +91 XXXXX XXXXX',
  supportHours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  grievanceOfficer: 'S Immanuvel',
  website: process.env.NEXT_PUBLIC_APP_URL || 'https://vaadagaiku.in',
  udyamNumber: 'UDYAM-TN-22-0083676',
  serviceAreas: 'Thanjavur, Kumbakonam and Thiruvarur',
  lastUpdated: '28 November 2026',
};
