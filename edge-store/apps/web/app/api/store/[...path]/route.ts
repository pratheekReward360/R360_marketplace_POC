import type { NextRequest } from 'next/server';
import { answer } from '@edge/mocks/catalogue';

/**
 * The store's product back end: /api/store/products, /api/store/menu and the rest of the catalogue contract.
 * Read only. Behind the same passcode as the pages (proxy.ts), so answers may be kept by this browser only.
 */
export function GET(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  const { status, body } = answer(pathname.replace(/^\/api/, ''), searchParams);
  return Response.json(body, { status, headers: { 'Cache-Control': status === 200 ? 'private, max-age=60' : 'no-store' } });
}
