// Meta Pixel helpers. Does nothing until NEXT_PUBLIC_META_PIXEL_ID is set,
// so builds and local dev work without a pixel.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';

type Fbq = (...args: unknown[]) => void;

export function trackPixel(event: string, params?: Record<string, unknown>) {
  if (!META_PIXEL_ID || typeof window === 'undefined') return;
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (typeof fbq === 'function') fbq('track', event, params);
}
