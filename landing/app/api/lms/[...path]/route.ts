import { NextRequest, NextResponse } from "next/server";
import { properPath } from "@/lib/pathUtils";
import { logBackendFetch } from "@/lib/backendRequestLogger";
import { resolveRequestUser } from "@/lib/backendMiddlewareLogger";

const LMS_API_BASE_URL = process.env.LMS_API_BASE_URL!;

function cookiePathRoot(): string {
  return properPath("/").replace(/\/+$/, "") || "/";
}

const APP_OWNED_COOKIES = new Set(["auth"]);

/**
 * One-shot helper: re-emit request cookies with app-root Path so Server Actions
 * can read LMS session cookies. Returns 204 with no body (nothing useful in Network).
 */
function migrateCookiePaths(req: NextRequest): NextResponse {
  const res = new NextResponse(null, { status: 204 });
  const cookieHeader = req.headers.get("cookie") || "";
  if (!cookieHeader) return res;

  const rootPath = cookiePathRoot();
  const legacyPaths = ["/api/lms", `${rootPath}/api/lms`, `${rootPath}/`].filter(
    (path) => path !== rootPath
  );
  const isHttps = req.nextUrl.protocol === "https:";
  const suffix = `HttpOnly; SameSite=Lax${isHttps ? "; Secure" : ""}`;

  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const name = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1);

    if (APP_OWNED_COOKIES.has(name)) continue;

    for (const legacyPath of legacyPaths) {
      res.headers.append("set-cookie", `${name}=; Path=${legacyPath}; Max-Age=0; ${suffix}`);
    }

    // Re-home cookies under app root. Keep HttpOnly; Secure only on HTTPS.
    res.headers.append("set-cookie", `${name}=${value}; Path=${rootPath}; ${suffix}`);
  }
  return res;
}

// Proxy handler to forward requests to the LMS API
async function proxy(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;

  // 1. Reconstruct the destination URL
  // Join the path segments (e.g., ['users', '123'] -> '/users/123')
  const pathString = path.join("/");

  if (pathString === "__session_path_migrate") {
    return migrateCookiePaths(req);
  }

  const fullPathString = `/${pathString}${req.nextUrl.search}`;
  const targetUrl = `${LMS_API_BASE_URL}${fullPathString}`;

  // 2️. Clone headers (includes cookies)
  const headers = new Headers(req.headers);
  headers.set("host", new URL(LMS_API_BASE_URL).host);

  const startedAt = Date.now();
  const user = resolveRequestUser(req);

  // 3️. Forward request
  let lmsRes: Response;
  try {
    lmsRes = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(),
      redirect: "manual",
    });
  } catch (error) {
    logBackendFetch("LMS-proxy", {
      method: req.method,
      url: targetUrl,
      user,
      durationMs: Date.now() - startedAt,
      error,
    });
    throw error;
  }

  logBackendFetch("LMS-proxy", {
    method: req.method,
    url: targetUrl,
    user,
    status: lmsRes.status,
    statusText: lmsRes.statusText,
    durationMs: Date.now() - startedAt,
  });

  // 4️. Create response
  const res = new NextResponse(lmsRes.body, {
    status: lmsRes.status,
    statusText: lmsRes.statusText,
  });

  // 5️. Forward headers EXCEPT set-cookie
  // Remove problematic headers
  lmsRes.headers.forEach((value, key) => {
    if (
      key.toLowerCase() !== "set-cookie" &&
      !["content-encoding", "content-length", "transfer-encoding"].includes(key.toLowerCase())
    ) {
      res.headers.set(key, value);
    }
  });

  // 6️. Rewrite ALL cookies (important)
  const setCookies = lmsRes.headers.getSetCookie();

  for (const cookie of setCookies) {
    res.headers.append("set-cookie", rewriteCookiePath(cookie));
  }

  return res;
}

function rewriteCookiePath(cookie: string) {
  const pathRegex = /Path=[^;]*/gi;
  // App-wide path so Server Actions (and page routes) receive LMS session cookies.
  // Keep `/api/lms` downloads working — `/api/lms` is under the app root path.
  const replacePath = cookiePathRoot();

  return (
    cookie
      // Rewrite Path
      .replace(pathRegex, `Path=${replacePath}`)
      // Optional: remove Domain if LMS sets it
      .replace(/Domain=[^;]+;?/gi, "")
  );
}

// Export supported methods
export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const PATCH = proxy;
