"use server";

import { cookies, headers as nextHeaders } from "next/headers";
import { properPath } from "@/lib/pathUtils";
import { logBackendFetch } from "@/lib/backendRequestLogger";
import { applyLmsClientIpHeaders, LMS_CLIENT_IP_HEADER, resolveClientIp } from "@/lib/clientIp";

const LMS_API_BASE_URL = process.env.LMS_API_BASE_URL!;

export type LmsProxyRequest = {
  method: string;
  path: string;
  query?: string;
  body?: unknown;
  tabId?: string;
  headers?: Record<string, string>;
};

export type LmsProxyResult = {
  status: number;
  statusText: string;
  data: unknown;
  headers: Record<string, string>;
};

function cookiePathRoot(): string {
  const base = properPath("/").replace(/\/+$/, "");
  return base === "" ? "/" : base;
}

function parseSetCookie(raw: string): {
  name: string;
  value: string;
  options: {
    path?: string;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: "lax" | "strict" | "none";
    maxAge?: number;
    expires?: Date;
  };
} | null {
  const parts = raw.split(";").map((part) => part.trim());
  if (!parts[0]) return null;

  const eq = parts[0].indexOf("=");
  if (eq <= 0) return null;

  const name = parts[0].slice(0, eq).trim();
  const value = parts[0].slice(eq + 1);
  const options: {
    path?: string;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: "lax" | "strict" | "none";
    maxAge?: number;
    expires?: Date;
  } = {
    // App-wide path so Server Actions on page routes receive LMS session cookies.
    path: cookiePathRoot(),
  };

  for (let i = 1; i < parts.length; i++) {
    const attr = parts[i];
    const attrEq = attr.indexOf("=");
    const key = (attrEq >= 0 ? attr.slice(0, attrEq) : attr).trim().toLowerCase();
    const val = attrEq >= 0 ? attr.slice(attrEq + 1).trim() : "";

    if (key === "httponly") options.httpOnly = true;
    else if (key === "secure") options.secure = true;
    else if (key === "samesite") {
      const normalized = val.toLowerCase();
      if (normalized === "lax" || normalized === "strict" || normalized === "none") {
        options.sameSite = normalized;
      }
    } else if (key === "max-age") {
      const maxAge = Number.parseInt(val, 10);
      if (!Number.isNaN(maxAge)) options.maxAge = maxAge;
    } else if (key === "expires") {
      const expires = new Date(val);
      if (!Number.isNaN(expires.getTime())) options.expires = expires;
    }
    // Ignore Domain / Path from LMS — we force app root path above.
  }

  return { name, value, options };
}

/**
 * Proxies LMS API calls on the server. Browser clients invoke this instead of
 * `/api/lms/*` so raw LMS JSON is not visible as a normal XHR response.
 */
export async function lmsProxyAction(request: LmsProxyRequest): Promise<LmsProxyResult> {
  const method = (request.method || "GET").toUpperCase();
  const path = request.path.startsWith("/") ? request.path : `/${request.path}`;
  const query = request.query?.replace(/^\?/, "") || "";
  const fullPathString = query ? `${path}?${query}` : path;
  const targetUrl = `${LMS_API_BASE_URL}${fullPathString}`;

  const cookieStore = await cookies();
  const incomingCookies = cookieStore.getAll().map((c) => c.name);
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const headers = new Headers();
  headers.set("content-type", "application/json");
  headers.set("host", new URL(LMS_API_BASE_URL).host);
  if (cookieHeader) {
    headers.set("cookie", cookieHeader);
  }
  if (request.tabId) {
    headers.set("tabId", request.tabId);
  }

  const clientIp = resolveClientIp(await nextHeaders());
  if (clientIp) {
    applyLmsClientIpHeaders(headers, clientIp);
  }

  const managedHeaderKeys = new Set([
    "cookie",
    "host",
    "content-type",
    "content-length",
    "tabid",
    "x-forwarded-for",
    "x-real-ip",
    LMS_CLIENT_IP_HEADER,
    "true-client-ip",
    "x-client-ip",
  ]);
  if (request.headers) {
    for (const [key, value] of Object.entries(request.headers)) {
      if (!value || managedHeaderKeys.has(key.toLowerCase())) continue;
      headers.set(key, value);
    }
  }

  const xsrf = cookieStore.get("XSRF-TOKEN") || cookieStore.get("XSRF-TOKEN".toLowerCase());
  if (xsrf?.value) {
    headers.set("X-XSRF-TOKEN", decodeURIComponent(xsrf.value));
  }

  const startedAt = Date.now();
  let lmsRes: Response;

  try {
    lmsRes = await fetch(targetUrl, {
      method,
      headers,
      body:
        method === "GET" || method === "HEAD"
          ? undefined
          : request.body === undefined
            ? undefined
            : typeof request.body === "string"
              ? request.body
              : JSON.stringify(request.body),
      redirect: "manual",
      cache: "no-store",
    });
  } catch (error) {
    logBackendFetch("LMS-action", {
      method,
      url: targetUrl,
      durationMs: Date.now() - startedAt,
      error,
    });
    throw error;
  }

  const durationMs = Date.now() - startedAt;
  const setCookies = lmsRes.headers.getSetCookie();
  const cookieWriteResults: Array<{ name: string; ok: boolean; error?: string }> = [];

  for (const setCookie of setCookies) {
    const parsed = parseSetCookie(setCookie);
    if (!parsed) {
      cookieWriteResults.push({ name: "(unparsed)", ok: false, error: setCookie.slice(0, 80) });
      continue;
    }
    try {
      cookieStore.set(parsed.name, parsed.value, parsed.options);
      cookieWriteResults.push({ name: parsed.name, ok: true });
    } catch (err) {
      cookieWriteResults.push({
        name: parsed.name,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const responseHeaders: Record<string, string> = {};
  lmsRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") return;
    responseHeaders[key] = value;
  });

  const contentType = lmsRes.headers.get("content-type") || "";
  let data: unknown = null;

  if (lmsRes.status !== 204) {
    if (contentType.includes("application/json")) {
      data = await lmsRes.json().catch(() => null);
    } else {
      const text = await lmsRes.text();
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }
    }
  }

  const lmsBody =
    data && typeof data === "object"
      ? {
          okResponse: (data as { okResponse?: boolean }).okResponse,
          status: (data as { status?: number }).status,
          statusDesc: (data as { statusDesc?: string }).statusDesc,
        }
      : null;

  const isLmsRejection = lmsBody != null && lmsBody.okResponse === false;

  logBackendFetch("LMS-action", {
    method,
    url: targetUrl,
    status: lmsRes.status,
    statusText: lmsRes.statusText,
    durationMs,
    error: isLmsRejection
      ? `LMS ${lmsBody?.status ?? "?"}: ${lmsBody?.statusDesc ?? "unknown"}`
      : undefined,
    meta: {
      lmsStatus: lmsBody?.status,
      lmsStatusDesc: lmsBody?.statusDesc,
      tabId: request.tabId || null,
      clientIp: clientIp || null,
      queryParams: [...new URLSearchParams(query).keys()].join(",") || null,
      forwardedCookies: incomingCookies,
      setCookieNames: cookieWriteResults.map((result) => result.name),
    },
  });

  return {
    status: lmsRes.status,
    statusText: lmsRes.statusText,
    data,
    headers: responseHeaders,
  };
}
