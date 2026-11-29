import { NextResponse, type NextRequest } from 'next/server';

const HOURLY_ENABLED = process.env.NEXT_PUBLIC_ENABLE_HOURLY === 'true';

// Block hidden-feature pages and APIs entirely, not just their links.
export function middleware(req: NextRequest) {
  if (HOURLY_ENABLED) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/razorpay')) {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }
  const home = pathname.startsWith('/admin') ? '/admin' : pathname.startsWith('/lender') ? '/lender' : '/tenant';
  return NextResponse.redirect(new URL(home, req.url));
}

export const config = {
  matcher: ['/tenant/hourly/:path*', '/lender/venues/:path*', '/admin/hourly/:path*', '/api/razorpay/:path*'],
};
