// Local rent details an owner can tick and a tenant can filter on.
// Stored on the public listing as one optional `details` map, so older
// listings without it keep working. Keys/values must match firestore.rules.

export interface RentDetails {
  tenants?: 'family' | 'bachelor_men' | 'bachelor_women' | 'any';
  bhk?: '1' | '2' | '3' | '4+';
  advance?: number;
  water?: 'corporation' | 'borewell' | 'both';
  eb?: 'separate' | 'shared';
  food?: 'veg_only' | 'any';
  parking?: 'none' | 'bike' | 'car';
}

export type ChoiceKey = Exclude<keyof RentDetails, 'advance'>;

type Label = { en: string; ta: string };

export const DETAIL_CHOICES: { key: ChoiceKey; label: Label; residentialOnly?: boolean; options: { value: string; label: Label }[] }[] = [
  {
    key: 'tenants', label: { en: 'Who can stay', ta: 'யாருக்கு' }, residentialOnly: true,
    options: [
      { value: 'family', label: { en: 'Family', ta: 'குடும்பம்' } },
      { value: 'bachelor_men', label: { en: 'Bachelor men', ta: 'ஆண் பேச்சிலர்' } },
      { value: 'bachelor_women', label: { en: 'Bachelor women', ta: 'பெண் பேச்சிலர்' } },
      { value: 'any', label: { en: 'Anyone', ta: 'யாரும்' } },
    ],
  },
  {
    key: 'bhk', label: { en: 'Bedrooms', ta: 'படுக்கை அறை' }, residentialOnly: true,
    options: [
      { value: '1', label: { en: '1 BHK', ta: '1 BHK' } },
      { value: '2', label: { en: '2 BHK', ta: '2 BHK' } },
      { value: '3', label: { en: '3 BHK', ta: '3 BHK' } },
      { value: '4+', label: { en: '4+ BHK', ta: '4+ BHK' } },
    ],
  },
  {
    key: 'water', label: { en: 'Water', ta: 'தண்ணீர்' },
    options: [
      { value: 'corporation', label: { en: 'Corporation', ta: 'மாநகராட்சி' } },
      { value: 'borewell', label: { en: 'Borewell', ta: 'போர்வெல்' } },
      { value: 'both', label: { en: 'Both', ta: 'இரண்டும்' } },
    ],
  },
  {
    key: 'eb', label: { en: 'EB meter', ta: 'EB மீட்டர்' },
    options: [
      { value: 'separate', label: { en: 'Separate', ta: 'தனி' } },
      { value: 'shared', label: { en: 'Shared', ta: 'பொது' } },
    ],
  },
  {
    key: 'food', label: { en: 'Food', ta: 'உணவு' }, residentialOnly: true,
    options: [
      { value: 'veg_only', label: { en: 'Veg only', ta: 'சைவம் மட்டும்' } },
      { value: 'any', label: { en: 'Veg / Non-veg', ta: 'சைவம் / அசைவம்' } },
    ],
  },
  {
    key: 'parking', label: { en: 'Parking', ta: 'பார்க்கிங்' },
    options: [
      { value: 'none', label: { en: 'None', ta: 'இல்லை' } },
      { value: 'bike', label: { en: 'Bike', ta: 'பைக்' } },
      { value: 'car', label: { en: 'Car', ta: 'கார்' } },
    ],
  },
];

export const ADVANCE_LABEL: Label = { en: 'Advance (₹)', ta: 'அட்வான்ஸ் (₹)' };

export const MAX_ADVANCE = 10000000;

/** Drop empty values so we never write blanks to Firestore. */
export function cleanDetails(d: RentDetails, propertyType: 'residential' | 'commercial' = 'residential'): RentDetails {
  const out: RentDetails = {};
  for (const c of DETAIL_CHOICES) {
    if (c.residentialOnly && propertyType !== 'residential') continue;
    const v = d[c.key];
    if (v && c.options.some((o) => o.value === v)) (out as any)[c.key] = v;
  }
  if (typeof d.advance === 'number' && d.advance > 0 && d.advance <= MAX_ADVANCE) out.advance = Math.round(d.advance);
  return out;
}

export interface DetailFilters {
  tenants: string;
  bhk: string;
  water: string;
  eb: string;
  food: string;
  parking: string;
  maxAdvance: string;
}

export const EMPTY_DETAIL_FILTERS: DetailFilters = { tenants: '', bhk: '', water: '', eb: '', food: '', parking: '', maxAdvance: '' };

export function hasDetailFilters(f: DetailFilters): boolean {
  return Object.values(f).some(Boolean);
}

/** A listing passes a set filter only if the owner filled that detail and it fits. */
export function matchesDetails(d: RentDetails | undefined, f: DetailFilters): boolean {
  const x = d || {};
  if (f.tenants) {
    // "Bachelor men" search also shows houses open to anyone; same for women and family.
    if (!x.tenants) return false;
    if (f.tenants !== 'any' && x.tenants !== f.tenants && x.tenants !== 'any') return false;
  }
  if (f.bhk && x.bhk !== f.bhk) return false;
  if (f.water) {
    if (!x.water) return false;
    if (x.water !== f.water && x.water !== 'both') return false;
  }
  if (f.eb && x.eb !== f.eb) return false;
  if (f.food) {
    if (!x.food) return false;
    // Someone who wants non-veg allowed needs 'any'; a veg family is fine with both.
    if (f.food === 'any' && x.food !== 'any') return false;
  }
  if (f.parking) {
    if (!x.parking) return false;
    const rank = { none: 0, bike: 1, car: 2 } as const;
    if (rank[x.parking] < rank[f.parking as keyof typeof rank]) return false;
  }
  if (f.maxAdvance) {
    if (typeof x.advance !== 'number') return false;
    if (x.advance > Number(f.maxAdvance)) return false;
  }
  return true;
}

/** Short badges for a listing card, e.g. ["Family", "2 BHK", "Advance ₹20,000"]. */
export function detailBadges(d: RentDetails | undefined, lang: 'en' | 'ta'): string[] {
  if (!d) return [];
  const out: string[] = [];
  for (const key of ['tenants', 'bhk', 'parking'] as ChoiceKey[]) {
    const c = DETAIL_CHOICES.find((x) => x.key === key)!;
    const o = c.options.find((o) => o.value === d[key]);
    if (!o) continue;
    if (key === 'parking') {
      if (d.parking === 'none') continue;
      out.push(`${lang === 'ta' ? 'பார்க்கிங்' : 'Parking'}: ${o.label[lang]}`);
    } else out.push(o.label[lang]);
  }
  if (typeof d.advance === 'number') out.push(`${lang === 'ta' ? 'அட்வான்ஸ்' : 'Advance'} ₹${d.advance.toLocaleString('en-IN')}`);
  return out;
}

/** Every filled detail as label/value rows, for the full listing view. */
export function detailRows(d: RentDetails | undefined, lang: 'en' | 'ta'): { label: string; value: string }[] {
  if (!d) return [];
  const rows: { label: string; value: string }[] = [];
  for (const c of DETAIL_CHOICES) {
    const o = c.options.find((o) => o.value === d[c.key]);
    if (o) rows.push({ label: c.label[lang], value: o.label[lang] });
  }
  if (typeof d.advance === 'number') rows.push({ label: ADVANCE_LABEL[lang], value: `₹${d.advance.toLocaleString('en-IN')}` });
  return rows;
}
