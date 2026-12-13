import { requireUser, errorResponse, HttpError } from '@/lib/server/auth';
import { parseCoords, isAllowedMapHost } from '@/lib/map-link';

export const dynamic = 'force-dynamic';

/**
 * POST /api/resolve-map-link { url }
 * Follows a Google Maps share link (e.g. maps.app.goo.gl/…) and returns { lat, lng }.
 * Only Google Maps hosts are followed, at most 5 redirects.
 */
export async function POST(req: Request) {
  try {
    await requireUser(req);
    const { url } = await req.json().catch(() => ({}));
    if (typeof url !== 'string' || url.length > 2000) throw new HttpError(400, 'Invalid link');

    const direct = parseCoords(url);
    if (direct) return Response.json(direct);

    let current: URL;
    try { current = new URL(url.trim()); } catch { throw new HttpError(400, 'Invalid link'); }

    for (let hop = 0; hop < 5; hop++) {
      if (current.protocol !== 'https:' || !isAllowedMapHost(current.hostname)) {
        throw new HttpError(400, 'Only Google Maps links are supported');
      }
      const res = await fetch(current.toString(), {
        redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VaadagaikuBot/1.0)' },
        signal: AbortSignal.timeout(5000),
      });
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        current = new URL(location, current);
        const coords = parseCoords(current.toString());
        if (coords) return Response.json(coords);
        continue;
      }
      // No more redirects: try the final URL, then the page itself.
      const fromUrl = parseCoords(current.toString());
      if (fromUrl) return Response.json(fromUrl);
      const html = (await res.text()).slice(0, 200_000);
      const fromHtml = parseCoords(html);
      if (fromHtml) return Response.json(fromHtml);
      break;
    }
    throw new HttpError(422, 'Could not read the location from this link');
  } catch (err) {
    return errorResponse(err);
  }
}
