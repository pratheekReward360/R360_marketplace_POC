import { NextRequest, NextResponse } from "next/server";
import {
  appendMiddlewareLogEntry,
  flushMiddlewareLogQueue,
  type MiddlewareLogEntry,
  type MiddlewareLogLevel,
  type MiddlewareLogType,
} from "@/lib/middlewareFileLogger";

export const runtime = "nodejs";

const ALLOWED_LEVELS = new Set<MiddlewareLogLevel>(["info", "warn", "error"]);
const ALLOWED_TYPES = new Set<MiddlewareLogType>(["api", "action", "error", "middleware"]);

function asString(value: unknown, max = 500): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function sanitizeMeta(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (entry == null) continue;
    if (typeof entry === "string") {
      out[key] = entry.length > 200 ? `${entry.slice(0, 200)}…` : entry;
    } else if (typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    } else {
      // Drop nested objects / arrays — keep the file high-level.
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (request.headers.get("x-internal-log") !== "1") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const action = asString(body.action) || asString(body.reason) || "middleware-event";
  const level = ALLOWED_LEVELS.has(body.level as MiddlewareLogLevel)
    ? (body.level as MiddlewareLogLevel)
    : "info";
  const type = ALLOWED_TYPES.has(body.type as MiddlewareLogType)
    ? (body.type as MiddlewareLogType)
    : "middleware";

  const entry: MiddlewareLogEntry = {
    ts: asString(body.ts) || asString(body.timestamp) || new Date().toISOString(),
    level,
    type,
    action,
    user: asString(body.user, 120),
    method: asString(body.method, 16),
    path: asString(body.path || body.pathname, 300),
    status: asNumber(body.status),
    durationMs: asNumber(body.durationMs),
    error: asString(body.error, 500),
    meta: sanitizeMeta(body.meta || body.details),
  };

  appendMiddlewareLogEntry(entry);
  await flushMiddlewareLogQueue();
  return NextResponse.json({ ok: true });
}
