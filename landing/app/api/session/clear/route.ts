import { NextRequest, NextResponse } from "next/server";
import { appendClearedSessionCookies } from "@/lib/sessionCookieClear";

/**
 * Expires every cookie on the request (HttpOnly included) under the path
 * variants this app may have written. Used before channel SSO (MB/IB/TE) so a
 * prior session cannot poison the new login.
 */
export async function POST(req: NextRequest) {
  const res = new NextResponse(null, { status: 204 });
  appendClearedSessionCookies(res, req);
  return res;
}
