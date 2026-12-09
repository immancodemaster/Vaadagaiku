// Towns we serve, and well-known areas in each (suggestions only — owners can type any area).
// Review/extend this list with local knowledge before launch.
export type TownId = 'thanjavur' | 'kumbakonam' | 'thiruvarur';

export const TOWNS: { id: TownId; en: string; ta: string }[] = [
  { id: 'thanjavur', en: 'Thanjavur', ta: 'தஞ்சாவூர்' },
  { id: 'kumbakonam', en: 'Kumbakonam', ta: 'கும்பகோணம்' },
  { id: 'thiruvarur', en: 'Thiruvarur', ta: 'திருவாரூர்' },
];

export const AREAS: Record<TownId, string[]> = {
  thanjavur: [
    'Medical College Road', 'Arulananda Nagar', 'Rajappa Nagar', 'Nanjikottai Road', 'Karanthai',
    'Vallam', 'Srinivasapuram', 'Yagappa Nagar', 'Old Bus Stand', 'New Bus Stand', 'Trichy Road',
    'Pudukkottai Road',
  ],
  kumbakonam: [
    'Mahamaham Tank', 'Big Street', 'Kamarajar Road', 'Railway Station Road', 'Darasuram',
    'Swamimalai', 'Thiruvidaimarudur',
  ],
  thiruvarur: [
    'Thiruvarur Town', 'Vijayapuram', 'Kodavasal', 'Koradacherry', 'Mannargudi', 'Needamangalam',
    'Nannilam',
  ],
};

/** Stored listing location is "Area, Town" (e.g. "Vallam, Thanjavur"). */
export function composeLocation(area: string, town: TownId | ''): string {
  const t = TOWNS.find((x) => x.id === town);
  const a = area.trim();
  if (!t) return a;
  return a ? `${a}, ${t.en}` : t.en;
}

export function parseLocation(location: string): { area: string; town: TownId | '' } {
  const loc = (location || '').trim();
  for (const t of TOWNS) {
    if (loc.toLowerCase() === t.en.toLowerCase()) return { area: '', town: t.id };
    const suffix = `, ${t.en}`.toLowerCase();
    if (loc.toLowerCase().endsWith(suffix)) return { area: loc.slice(0, -suffix.length), town: t.id };
  }
  return { area: loc, town: '' };
}

/** True when a listing's location belongs to the town (old free-text listings match by name). */
export function inTown(location: string, town: TownId | ''): boolean {
  if (!town) return true;
  const t = TOWNS.find((x) => x.id === town)!;
  const loc = (location || '').toLowerCase();
  return loc.includes(t.en.toLowerCase()) || AREAS[town].some((a) => loc.includes(a.toLowerCase()));
}
