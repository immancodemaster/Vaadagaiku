// Read latitude/longitude out of a Google Maps link.
// Works for full links (…/@10.78,79.13,17z, ?q=10.78,79.13, …!3d10.78!4d79.13).
// Short share links (maps.app.goo.gl/…) carry no coordinates; the server
// route /api/resolve-map-link follows them to the full link first.

export interface Coords { lat: number; lng: number }

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';

function valid(lat: number, lng: number): Coords | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

export function parseCoords(input: string): Coords | null {
  let text = input.trim();
  try { text = decodeURIComponent(text); } catch { /* keep raw */ }

  // Place pin: !3d<lat>!4d<lng> (most precise, use first)
  let m = text.match(new RegExp(`!3d${NUM}!4d${NUM}`));
  if (m) return valid(+m[1], +m[2]);

  // q= / query= / ll= / destination= / center=
  m = text.match(new RegExp(`[?&](?:q|query|ll|destination|daddr|center)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`));
  if (m) return valid(+m[1], +m[2]);

  // Map view: /@<lat>,<lng>
  m = text.match(new RegExp(`@${NUM},${NUM}`));
  if (m) return valid(+m[1], +m[2]);

  // Plain "10.78, 79.13" typed or pasted alone
  m = text.match(new RegExp(`^${NUM}\\s*,\\s*${NUM}$`));
  if (m) return valid(+m[1], +m[2]);

  return null;
}

const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:com|co\.in)$/;
const SHORT_HOST = /^(?:maps\.app\.goo\.gl|goo\.gl|g\.co)$/;

/** Hosts we are willing to follow (Google Maps only). */
export function isAllowedMapHost(host: string): boolean {
  return GOOGLE_HOST.test(host) || SHORT_HOST.test(host);
}

export function isShortMapLink(url: string): boolean {
  try { return SHORT_HOST.test(new URL(url).hostname); } catch { return false; }
}
