// Types that match the data the app actually reads and writes in Firestore.
// Timestamps are Firestore Timestamps on read; kept loose (`any`) so pages can
// sort on `.seconds` without importing Firestore types everywhere.
type FsTime = any;

// ─── Users ────────────────────────────────────────────────────────────────────
export type Role = 'tenant' | 'lender' | 'mediator' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  role: Role;
  createdAt?: FsTime;
}

// ─── Properties ───────────────────────────────────────────────────────────────
export type PropertyType = 'residential' | 'commercial';

/** Public listing data (properties/{id}). Phone and address are NOT here —
 *  they live in properties/{id}/private/contact and are only readable by the
 *  owner, admins, or a tenant who has unlocked the listing. */
export interface Property {
  id: string;
  userId: string;
  lenderName: string;
  propertyType: PropertyType;
  title: string;
  description: string;
  rent: number;
  location: string;
  videoUrl?: string;
  photos?: string[];
  views: number;
  likesCount: number;
  savesCount: number;
  featured: boolean;
  available: boolean;
  verified: boolean;
  /** Set only when an admin checked the house in person (proof is in visits/). */
  visitedAt?: FsTime;
  /** Who posted it: the owner (default) or a mediator who charges a fee. */
  postedBy?: 'owner' | 'mediator';
  /** Mediator listings only: the fee the mediator asks to close the deal, e.g. "1 month rent". */
  mediatorFee?: string;
  /** Optional local rent details (who can stay, BHK, advance, water, EB, food, parking). */
  details?: import('@/lib/rentDetails').RentDetails;
  lat?: number;
  lng?: number;
  createdAt?: FsTime;
  /** Only present when the viewer is the owner/admin and the page merged it in. */
  phone?: string;
  address?: string;
}

export interface PropertyContact {
  phone: string;
  address: string;
  ownerName?: string;
  /** Exact GPS of the property (private: it reveals the house). */
  lat?: number;
  lng?: number;
  /** When the owner agreed to share this contact with pass holders. */
  consentAt?: FsTime;
}

/** Admin-only proof of one site visit (visits/{id}). */
export interface Visit {
  id: string;
  propertyId: string;
  adminUid: string;
  lat: number;
  lng: number;
  accuracyM: number;
  distanceM?: number;
  note: string;
  /** Storage paths, not URLs. */
  photos: string[];
  visitedAt?: FsTime;
}

// ─── Tenant Pass (₹50 → 7 days, up to 5 contacts) ─────────────────────────────
export interface TenantPass {
  userId: string;
  orderId: string;
  amount: number;
  contactsLimit: number;
  contactsUsed: number;
  startsAt: FsTime;
  expiresAt: FsTime;
  status: 'active' | 'expired';
}

export interface Payment {
  id: string;
  userId: string;
  orderId: string;
  cfPaymentId?: string;
  amount: number;
  currency: 'INR';
  gateway: 'cashfree';
  product: 'tenant_pass';
  status: 'pending' | 'completed' | 'failed';
  /** Admin-only marker: tenant found a house through the app. */
  happy?: boolean;
  createdAt?: FsTime;
  paidAt?: FsTime;
  // Legacy per-contact payments had a propertyId.
  propertyId?: string;
}

export interface Unlock {
  userId: string;
  propertyId: string;
  passId: string;
  unlockedAt: FsTime;
}

// ─── Hourly venues (sports turfs) ─────────────────────────────────────────────
export type Sport = 'cricket' | 'football' | 'badminton' | 'basketball' | 'volleyball' | 'other';
export type PricingModel = 'per_hour' | 'per_head';

export interface Venue {
  id: string;
  ownerId: string;
  ownerName: string;
  sport: Sport;
  name: string;
  description: string;
  location: string;
  address: string;
  phone: string;
  pricingModel: PricingModel;
  pricePerHour: number;
  pricePerHead?: number;
  openFrom: number;
  openTo: number;
  available: boolean;
  verified: boolean;
  lat?: number;
  lng?: number;
  createdAt?: FsTime;
}

export interface Booking {
  id: string;
  venueId: string;
  venueName: string;
  userId: string;
  userName: string;
  date: string;
  hour: number;
  amount: number;
  players?: number;
  status: 'confirmed' | 'cancelled';
  createdAt?: FsTime;
}

// ─── Gateway SDK shapes ───────────────────────────────────────────────────────
export interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  prefill?: { contact?: string; name?: string };
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
}
