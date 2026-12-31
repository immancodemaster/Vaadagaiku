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

/** Tamil names for the areas above, where sound alone does not match (or people use another word). */
const AREA_TA: Record<string, string[]> = {
  'Medical College Road': ['மருத்துவக் கல்லூரி சாலை', 'மருத்துவக்கல்லூரி சாலை', 'மெடிக்கல் காலேஜ் ரோடு'],
  'Srinivasapuram': ['சீனிவாசபுரம்', 'ஸ்ரீநிவாசபுரம்'],
  'Old Bus Stand': ['பழைய பஸ் ஸ்டாண்ட்', 'பழைய பேருந்து நிலையம்'],
  'New Bus Stand': ['புதிய பஸ் ஸ்டாண்ட்', 'புதிய பேருந்து நிலையம்'],
  'Nanjikottai Road': ['நாஞ்சிக்கோட்டை சாலை', 'நாஞ்சிக்கோட்டை ரோடு'],
  'Trichy Road': ['திருச்சி சாலை', 'திருச்சி ரோடு'],
  'Pudukkottai Road': ['புதுக்கோட்டை சாலை', 'புதுக்கோட்டை ரோடு'],
  'Mahamaham Tank': ['மகாமக குளம்', 'மகாமகக் குளம்'],
  'Big Street': ['பெரிய தெரு', 'பெரிய வீதி'],
  'Kamarajar Road': ['காமராஜர் சாலை', 'காமராஜர் ரோடு'],
  'Railway Station Road': ['ரயில் நிலைய சாலை', 'ரயில்வே ஸ்டேஷன் ரோடு'],
  'Thiruvarur Town': ['திருவாரூர் டவுன்', 'திருவாரூர் நகர்'],
};

const TAMIL = /[\u0B80-\u0BFF]/;
const TA_SOUND: Record<string, string> = {
  க: 'k', ங: 'n', ச: 's', ஞ: 'n', ட: 't', ண: 'n', த: 't', ந: 'n', ப: 'p', ம: 'm', ய: 'y', ர: 'r', ல: 'l',
  வ: 'v', ழ: 'l', ள: 'l', ற: 'r', ன: 'n', ஜ: 's', ஷ: 's', ஸ: 's',
};

/** Consonant sounds only, so "வல்லம்" and "Vallam" both become "vlm". */
function sound(word: string): string {
  const s = TAMIL.test(word)
    ? Array.from(word).map((c) => TA_SOUND[c] ?? '').join('')
    : word.toLowerCase()
        .replace(/zh/g, 'l').replace(/ch|sh/g, 's')
        .replace(/[gcq]/g, 'k').replace(/d/g, 't').replace(/[bf]/g, 'p').replace(/w/g, 'v').replace(/[jz]/g, 's')
        .replace(/[^klmnprstvy]/g, '');
  return s.replace(/(.)\1+/g, '$1');
}

const words = (s: string) => s.split(/[\s,./()-]+/).filter(Boolean);

/** Area search that works in Tamil or English, whichever way the owner typed the location. */
export function matchesLocation(location: string, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const loc = (location || '').toLowerCase();
  if (loc.includes(q)) return true;
  if (TAMIL.test(q) === TAMIL.test(loc) && !TAMIL.test(q)) return false; // both English: plain match only

  // Known names, both ways: Tamil search on an English location, or English search on a Tamil one.
  const names = [
    ...TOWNS.map((t) => [t.en, t.ta]),
    ...Object.entries(AREA_TA).map(([en, ta]) => [en, ...ta]),
  ].map((group) => group.map((n) => n.toLowerCase()));
  if (names.some((g) => g.some((n) => loc.includes(n)) && g.some((n) => n.includes(q)))) return true;

  // Any other area: every searched word must sound like the start of a word in the location.
  const locSounds = words(loc).map(sound);
  return words(q).every((w) => {
    const s = sound(w);
    return s.length >= 2 && locSounds.some((l) => l.startsWith(s));
  });
}
