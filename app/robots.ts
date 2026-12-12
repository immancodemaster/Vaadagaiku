import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_APP_URL || 'https://vaadagaiku.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/lender', '/role-select'] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
