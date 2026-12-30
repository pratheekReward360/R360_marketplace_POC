import { NextResponse } from 'next/server';
import { ACCESS_COOKIE, accessToken, safeNext } from '@/lib/access';

export async function POST(req: Request) {
  const form = await req.formData();
  const next = safeNext(form.get('next'));
  const code = process.env.SITE_PASSCODE;
  const given = String(form.get('passcode') ?? '').trim();
  if (!code || given !== code) {
    return NextResponse.redirect(new URL(`/EdgeRewards3.0/gate?error=1&next=${encodeURIComponent(next)}`, req.url), 303);
  }
  const res = NextResponse.redirect(new URL(`/EdgeRewards3.0${next}`, req.url), 303);
  res.cookies.set(ACCESS_COOKIE, await accessToken(code), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 60 });
  return res;
}
