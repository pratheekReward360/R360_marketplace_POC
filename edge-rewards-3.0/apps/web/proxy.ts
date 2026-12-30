import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, accessToken } from '@/lib/access';

/** Hosted previews: every page asks for the team passcode first, and nothing is indexed by search engines. */
export async function proxy(req: NextRequest) {
  const code = process.env.SITE_PASSCODE;
  if (!code) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  const open = pathname === '/gate' || pathname.startsWith('/gate/');
  const ok = open || req.cookies.get(ACCESS_COOKIE)?.value === (await accessToken(code));
  const res = ok ? NextResponse.next() : NextResponse.redirect(new URL(`/EdgeRewards3.0/gate?next=${encodeURIComponent(pathname + search)}`, req.url));
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export const config = {
  // Static build files, photos, fonts, icons and the app manifest load without the cookie (phones fetch the
  // manifest without cookies when installing); every page and data route is gated.
  matcher: ['/((?!_next/static|_next/image|assets/|favicon.ico|manifest.webmanifest).*)'],
};
