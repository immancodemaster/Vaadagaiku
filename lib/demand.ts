// Tenant "Demand": a tenant posts what house they need; mediators see the list.
// Public part lives in demands/{id} (no phone). Name + phone live in
// demands/{id}/private/contact and only show to the tenant, admins and
// mediators, and only while the tenant has agreed to be contacted.
// Keys/values must match firestore.rules.

import { TownId } from './areas';

type Label = { en: string; ta: string };

export type DemandBhk = '1' | '2' | '3' | '4+';
export type DemandTenants = 'family' | 'bachelor_men' | 'bachelor_women';
export type DemandNeed = 'bike_parking' | 'car_parking' | 'separate_eb' | 'borewell' | 'ground_floor' | 'pets';
export type DemandMoveBy = 'now' | '15d' | '1m' | 'later';

export interface Demand {
  id: string;
  uid: string;
  town: TownId;
  area: string;
  budget: number;
  bhk: DemandBhk;
  tenants: DemandTenants;
  needs: DemandNeed[];
  moveBy: DemandMoveBy;
  note?: string;
  consent: boolean;
  status: 'open' | 'closed';
  createdAt?: any;
}

export const BHK_OPTIONS: { value: DemandBhk; label: Label }[] = [
  { value: '1', label: { en: '1 BHK', ta: '1 BHK' } },
  { value: '2', label: { en: '2 BHK', ta: '2 BHK' } },
  { value: '3', label: { en: '3 BHK', ta: '3 BHK' } },
  { value: '4+', label: { en: '4+ BHK', ta: '4+ BHK' } },
];

export const TENANT_OPTIONS: { value: DemandTenants; label: Label }[] = [
  { value: 'family', label: { en: 'Family', ta: 'குடும்பம்' } },
  { value: 'bachelor_men', label: { en: 'Bachelor men', ta: 'ஆண் பேச்சிலர்' } },
  { value: 'bachelor_women', label: { en: 'Bachelor women', ta: 'பெண் பேச்சிலர்' } },
];

export const NEED_OPTIONS: { value: DemandNeed; label: Label }[] = [
  { value: 'bike_parking', label: { en: 'Bike parking', ta: 'பைக் பார்க்கிங்' } },
  { value: 'car_parking', label: { en: 'Car parking', ta: 'கார் பார்க்கிங்' } },
  { value: 'separate_eb', label: { en: 'Separate EB', ta: 'தனி EB' } },
  { value: 'borewell', label: { en: 'Borewell water', ta: 'போர்வெல் தண்ணீர்' } },
  { value: 'ground_floor', label: { en: 'Ground floor', ta: 'தரை தளம்' } },
  { value: 'pets', label: { en: 'Pets allowed', ta: 'செல்லப்பிராணி' } },
];

export const MOVE_OPTIONS: { value: DemandMoveBy; label: Label }[] = [
  { value: 'now', label: { en: 'Right away', ta: 'உடனே' } },
  { value: '15d', label: { en: 'Within 15 days', ta: '15 நாளில்' } },
  { value: '1m', label: { en: 'Within a month', ta: 'ஒரு மாதத்தில்' } },
  { value: 'later', label: { en: 'Later', ta: 'பிறகு' } },
];

export const MAX_BUDGET = 1000000;

export function labelOf<T extends string>(opts: { value: T; label: Label }[], v: T | undefined, lang: 'en' | 'ta'): string {
  return opts.find((o) => o.value === v)?.label[lang] ?? '';
}
