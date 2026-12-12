import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_APP_URL || 'https://vaadagaiku.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['', '/tenant', '/login', '/pricing', '/contact', '/terms', '/privacy', '/refund'];
  return pages.map((p) => ({
    url: `${SITE}${p}`,
    changeFrequency: p === '' || p === '/tenant' ? 'daily' : 'monthly',
    priority: p === '' ? 1 : 0.5,
  }));
}
