import { NextRequest, NextResponse } from "next/server";
import { properPath } from "@/lib/pathUtils";

/** Cookies this app / LMS proxy own. Do not clear bank/domain cookies — that
 * multiplies Set-Cookie headers and can make nginx/ALB return HTTP 502. */
const SESSION_COOKIE_CANONICAL = [
  "auth",
  "XSRF-TOKEN",
  "SESSION",
  "JSESSIONID",
  "RSJSESSIONID",
  "domain",
] as const;

const SESSION_COOKIE_NAMES = new Set(SESSION_COOKIE_CANONICAL.map((name) => name.toLowerCase()));
const LMS_SESSION_COOKIE_NAMES = new Set(["session", "jsessionid", "rsjsessionid"]);
const LMS_LOGOUT_TIMEOUT_MS = 3000;

function cookiePathRoot(): string {
  return properPath("/").replace(/\/+$/, "") || "/";
}

/** Paths under which this app (or LMS proxy) may have set session cookies. */
export function sessionCookieClearPaths(): string[] {
  const rootPath = cookiePathRoot();
  return [...new Set(["/", rootPath, `${rootPath}/`, `${rootPath}/api/lms`, "/api/lms"])].filter(
    Boolean
  );
}

function isSessionCookieName(name: string): boolean {
  return SESSION_COOKIE_NAMES.has(name.toLowerCase());
}

/**
 * Invalidates the Spring session while its cookie is still available.
 * Channel-entry redirects clear cookies immediately afterward, so attempting
 * logout from the destination page would be too late.
 */
async function invalidateLmsSession(req: NextRequest): Promise<void> {
  const requestCookies = req.cookies.getAll();
  if (!requestCookies.some(({ name }) => LMS_SESSION_COOKIE_NAMES.has(name.toLowerCase()))) {
    return;
  }

  const apiBaseUrl = process.env.LMS_API_BASE_URL;
  if (!apiBaseUrl) return;

  const forwardedCookies = requestCookies
    .filter(({ name }) => isSessionCookieName(name) && name.toLowerCase() !== "auth")
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  try {
    const headers = new Headers({
      "content-type": "application/json",
      cookie: forwardedCookies,
      host: new URL(apiBaseUrl).host,
    });

    const xsrfCookie = requestCookies.find(({ name }) => name.toLowerCase() === "xsrf-token");
    if (xsrfCookie?.value) {
      headers.set("X-XSRF-TOKEN", decodeURIComponent(xsrfCookie.value));
    }

    await fetch(`${apiBaseUrl.replace(/\/+$/, "")}/logout`, {
      method: "POST",
      headers,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(LMS_LOGOUT_TIMEOUT_MS),
    });
  } catch {
    // Cookie clearing must still proceed if LMS is unavailable.
  }
}

function requestIsHttps(req: NextRequest): boolean {
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) return forwardedProto.toLowerCase() === "https";
  return req.nextUrl.protocol === "https:";
}

/**
 * Resolve a redirect Location that keeps the browser on the public host.
 *
 * Behind reverse proxies, `req.nextUrl.origin` is the internal VM
 * (e.g. http://vmnxedgelearnapp01:6050). A relative Location lets the browser
 * resolve against the host it already used (edgerewards.axis.bank.in).
 */
function resolveRedirectLocation(req: NextRequest, absoluteOrPath: string): string {
  if (absoluteOrPath.startsWith("http://") || absoluteOrPath.startsWith("https://")) {
    return absoluteOrPath;
  }

  const path = absoluteOrPath.startsWith("/") ? absoluteOrPath : `/${absoluteOrPath}`;

  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

  if (forwardedHost) {
    const proto = (forwardedProto || (requestIsHttps(req) ? "https" : "http")).replace(/:$/, "");
    return `${proto}://${forwardedHost}${path}`;
  }

  if (siteUrl) {
    return `${siteUrl}${path}`;
  }

  // Relative Location — browser stays on the public host it POSTed to.
  return path;
}

/**
 * Append Set-Cookie headers that expire LMS / app session cookies only.
 * Call on channel-SSO entry redirects and `/api/session/clear`.
 */
export function appendClearedSessionCookies(res: NextResponse, req: NextRequest): void {
  const names = new Set<string>(SESSION_COOKIE_CANONICAL);

  const cookieHeader = req.headers.get("cookie");
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const name = part.split("=")[0]?.trim();
      if (name && isSessionCookieName(name)) {
        names.add(name);
      }
    }
  }

  const paths = sessionCookieClearPaths();
  const isHttps = requestIsHttps(req);
  const expiry = `Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${
    isHttps ? "; Secure" : ""
  }`;

  for (const name of names) {
    for (const path of paths) {
      res.headers.append("Set-Cookie", `${name}=; Path=${path}; ${expiry}`);
    }
  }
}

/** Redirect to a same-origin path while wiping session cookies first. */
export function redirectWithClearedSession(req: NextRequest, absoluteOrPath: string): NextResponse {
  const location = resolveRedirectLocation(req, absoluteOrPath);

  // Manual response so we can emit a relative Location when needed.
  // NextResponse.redirect(new URL(..., req.nextUrl.origin)) bakes in the
  // internal VM hostname behind the load balancer.
  const res = new NextResponse(null, {
    status: 303,
    headers: { Location: location },
  });
  appendClearedSessionCookies(res, req);
  return res;
}

/**
 * Ends the existing LMS session before removing the browser's only reference
 * to it, then starts the channel login with a clean cookie jar.
 */
export async function redirectWithInvalidatedSession(
  req: NextRequest,
  absoluteOrPath: string
): Promise<NextResponse> {
  await invalidateLmsSession(req);
  return redirectWithClearedSession(req, absoluteOrPath);
}
