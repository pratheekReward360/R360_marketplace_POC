import { buildCspHeader } from "@/lib/csp";
import { logBackendMiddlewareEvent } from "@/lib/backendMiddlewareLogger";
import { LMS_CLIENT_IP_HEADER, resolveClientIp } from "@/lib/clientIp";
import { isDemoMode } from "@/lib/demoMode";
import { NextRequest, NextResponse } from "next/server";

function getAllowedHosts(): string[] {
  return (process.env.HOST_HEADER_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

function isAllowedHost(value: string | null, allowedHosts: string[]): boolean {
  if (!value) return false;
  const v = value.toLowerCase();
  return allowedHosts.includes(v) || allowedHosts.includes(v.split(":")[0]);
}

/** EdgeStore and Edge Rewards 3.0 only work under their exact spelling, so fix the case if typed. */
const ZONE_PATHS = ["/EdgeStore", "/EdgeRewards3.0"];

function getZoneRedirect(pathname: string): string | null {
  const lower = pathname.toLowerCase();
  for (const zone of ZONE_PATHS) {
    const match = zone.toLowerCase();
    if (lower !== match && !lower.startsWith(`${match}/`)) continue;
    return pathname.startsWith(zone) ? null : zone + pathname.slice(zone.length);
  }
  return null;
}

/** Local demo only: prints each opened page, to show whether a click reached the server. */
function logDemoVisit(request: NextRequest) {
  if (!isDemoMode() || request.headers.get("sec-fetch-dest") !== "document") return;
  const time = new Date().toLocaleTimeString("en-GB");
  const from = request.headers.get("referer") ?? "typed or reloaded";
  console.info(`[visit] ${time} ${request.nextUrl.pathname} from ${from}`);
}

export function proxy(request: NextRequest) {
  logDemoVisit(request);
  if (ZONE_PATHS.includes(request.nextUrl.pathname)) return NextResponse.next();

  const zoneRedirect = getZoneRedirect(request.nextUrl.pathname);
  if (zoneRedirect) {
    return NextResponse.redirect(new URL(zoneRedirect + request.nextUrl.search, request.url));
  }

  if (request.nextUrl.pathname === "/api/internal/middleware-logs") {
    return NextResponse.next();
  }

  const allowedHosts = getAllowedHosts();

  if (allowedHosts.length > 0) {
    const host = request.headers.get("host");
    const forwardedHost = request.headers.get("x-forwarded-host");
    if (
      !isAllowedHost(host, allowedHosts) ||
      (forwardedHost && !isAllowedHost(forwardedHost, allowedHosts))
    ) {
      logBackendMiddlewareEvent(request, {
        status: 400,
        reason: "invalid-host",
        details: {
          host,
          forwardedHost,
        },
      });
      return new NextResponse("Invalid host", { status: 400 });
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCspHeader(nonce);
  const reportOnly = (process.env.CSP_REPORT_ONLY || "").toLowerCase() === "true";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const clientIp = resolveClientIp(request.headers);
  if (clientIp) {
    requestHeaders.set(LMS_CLIENT_IP_HEADER, clientIp);
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.headers.set(
    reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy",
    csp
  );
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  return response;
}

export const config = {
  matcher: [
    "/EdgeStore",
    "/EdgeRewards3.0",
    {
      source:
        "/((?!EdgeStore(?:/|$)|EdgeRewards3\\.0(?:/|$)|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff2?|ttf|eot)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
