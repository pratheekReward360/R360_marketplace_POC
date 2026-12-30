import { NextRequest } from "next/server";
import { resolveClientIp } from "@/lib/clientIp";

interface BackendMiddlewareLogOptions {
  status: number;
  reason: string;
  level?: "info" | "warn" | "error";
  details?: Record<string, unknown>;
}

export function resolveRequestUser(request: NextRequest): string | undefined {
  const raw = request.cookies.get("auth")?.value;
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as { sessionId?: string };
    if (parsed?.sessionId) return `session:${parsed.sessionId}`;
    return "authenticated";
  } catch {
    return "authenticated";
  }
}

export function logBackendMiddlewareEvent(
  request: NextRequest,
  options: BackendMiddlewareLogOptions
): void {
  const isError = options.status >= 400;
  const user = resolveRequestUser(request);
  const logEndpoint = new URL("/api/internal/middleware-logs", request.nextUrl.origin);

  void fetch(logEndpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-internal-log": "1",
    },
    body: JSON.stringify({
      ts: new Date().toISOString(),
      level: options.level || (isError ? "error" : "info"),
      type: "middleware",
      action: options.reason,
      user,
      method: request.method,
      path: request.nextUrl.pathname,
      status: options.status,
      meta: {
        ...(options.details || {}),
        ...(request.nextUrl.search ? { search: request.nextUrl.search } : {}),
        ip: resolveClientIp(request.headers),
        host: request.headers.get("host") || undefined,
      },
      error: isError ? options.reason : undefined,
    }),
  }).catch(() => {
    // Logging should never block request processing.
  });
}
