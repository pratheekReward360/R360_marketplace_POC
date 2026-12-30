import { promises as fs } from "node:fs";
import path from "node:path";

/** Project-relative log dir: <repo>/app/edgeRewards/middleware.log */
const DEFAULT_LOG_DIR = path.join(process.cwd(), "app", "edgeRewards");

export const MIDDLEWARE_LOG_DIR = process.env.MIDDLEWARE_LOG_DIR?.trim() || DEFAULT_LOG_DIR;
export const MIDDLEWARE_LOG_FILE = path.join(MIDDLEWARE_LOG_DIR, "middleware.log");

const MAX_BYTES = Math.max(
  256 * 1024,
  Number(process.env.MIDDLEWARE_LOG_MAX_BYTES) || 5 * 1024 * 1024
);

const MAX_FILES = Math.max(1, Number(process.env.MIDDLEWARE_LOG_MAX_FILES) || 5);
const RETENTION_MS =
  Math.max(1, Number(process.env.MIDDLEWARE_LOG_RETENTION_DAYS) || 7) * 24 * 60 * 60 * 1000;
const CONSOLE_MIRROR_MAX_CHARS = 500;

export type MiddlewareLogLevel = "info" | "warn" | "error";
export type MiddlewareLogType = "api" | "action" | "error" | "middleware";

export interface MiddlewareLogEntry {
  ts: string;
  level: MiddlewareLogLevel;
  type: MiddlewareLogType;
  action: string;
  user?: string;
  method?: string;
  path?: string;
  status?: number;
  durationMs?: number;
  error?: string;
  meta?: Record<string, unknown>;
}

let writeQueue: Promise<void> = Promise.resolve();
let consolePatched = false;
let lastRotateCheckAt = 0;

function enqueueWrite(task: () => Promise<void>): void {
  writeQueue = writeQueue.then(task).catch(() => {
    // Keep the queue alive even if one write fails.
  });
}

function isRotatedLogName(name: string): boolean {
  return name.startsWith("middleware.") && name.endsWith(".log") && name !== "middleware.log";
}

async function pruneOldLogs(): Promise<void> {
  let names: string[];
  try {
    names = await fs.readdir(MIDDLEWARE_LOG_DIR);
  } catch {
    return;
  }

  const now = Date.now();
  const rotated: { name: string; fullPath: string; mtimeMs: number }[] = [];

  for (const name of names) {
    if (!isRotatedLogName(name)) continue;
    const fullPath = path.join(MIDDLEWARE_LOG_DIR, name);
    try {
      const stat = await fs.stat(fullPath);
      if (now - stat.mtimeMs > RETENTION_MS) {
        await fs.unlink(fullPath).catch(() => undefined);
        continue;
      }
      rotated.push({ name, fullPath, mtimeMs: stat.mtimeMs });
    } catch {
      // skip unreadable entries
    }
  }

  rotated.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const file of rotated.slice(MAX_FILES)) {
    await fs.unlink(file.fullPath).catch(() => undefined);
  }
}

async function rotateIfNeeded(): Promise<void> {
  const now = Date.now();
  if (now - lastRotateCheckAt < 2000) return;
  lastRotateCheckAt = now;

  let size = 0;
  try {
    size = (await fs.stat(MIDDLEWARE_LOG_FILE)).size;
  } catch {
    return;
  }
  if (size < MAX_BYTES) return;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const archived = path.join(MIDDLEWARE_LOG_DIR, `middleware.${stamp}.log`);
  try {
    await fs.rename(MIDDLEWARE_LOG_FILE, archived);
  } catch {
    return;
  }
  await fs.writeFile(MIDDLEWARE_LOG_FILE, "", "utf8").catch(() => undefined);
  await pruneOldLogs();
}

export async function ensureMiddlewareLogFile(): Promise<string> {
  await fs.mkdir(MIDDLEWARE_LOG_DIR, { recursive: true });
  try {
    await fs.access(MIDDLEWARE_LOG_FILE);
  } catch {
    await fs.writeFile(MIDDLEWARE_LOG_FILE, "", "utf8");
  }
  await pruneOldLogs();
  return MIDDLEWARE_LOG_FILE;
}

export function getMiddlewareLogFilePath(): string {
  return MIDDLEWARE_LOG_FILE;
}

/** Append a single NDJSON line to middleware.log (with rotation). */
export function appendMiddlewareLogLine(line: string): void {
  const entry = `${line.endsWith("\n") ? line : `${line}\n`}`;
  enqueueWrite(async () => {
    await ensureMiddlewareLogFile();
    await rotateIfNeeded();
    await fs.appendFile(MIDDLEWARE_LOG_FILE, entry, "utf8");
  });
}

export function appendMiddlewareLogEntry(
  entry: Partial<MiddlewareLogEntry> & Pick<MiddlewareLogEntry, "action" | "type">
): void {
  const normalized: MiddlewareLogEntry = {
    ts: entry.ts || new Date().toISOString(),
    level: entry.level || "info",
    type: entry.type,
    action: entry.action,
    ...(entry.user ? { user: entry.user } : {}),
    ...(entry.method ? { method: entry.method } : {}),
    ...(entry.path ? { path: entry.path } : {}),
    ...(entry.status != null ? { status: entry.status } : {}),
    ...(entry.durationMs != null ? { durationMs: entry.durationMs } : {}),
    ...(entry.error ? { error: entry.error } : {}),
    ...(entry.meta && Object.keys(entry.meta).length > 0 ? { meta: entry.meta } : {}),
  };

  appendMiddlewareLogLine(JSON.stringify(normalized));
}

export function logMiddlewareAction(
  action: string,
  options?: {
    level?: MiddlewareLogLevel;
    user?: string;
    method?: string;
    path?: string;
    status?: number;
    meta?: Record<string, unknown>;
    error?: string;
  }
): void {
  appendMiddlewareLogEntry({
    type: options?.error ? "error" : "action",
    level: options?.level || (options?.error ? "error" : "info"),
    action,
    user: options?.user,
    method: options?.method,
    path: options?.path,
    status: options?.status,
    error: options?.error,
    meta: options?.meta,
  });
}

export async function flushMiddlewareLogQueue(): Promise<void> {
  await writeQueue;
}

function truncateMessage(message: string): string {
  if (message.length <= CONSOLE_MIRROR_MAX_CHARS) return message;
  return `${message.slice(0, CONSOLE_MIRROR_MAX_CHARS)}…`;
}

export function installConsoleFileLogging(): void {
  if (consolePatched || typeof console === "undefined") return;
  consolePatched = true;

  for (const level of ["warn", "error"] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      original(...args);
      try {
        const message = truncateMessage(
          args
            .map((value) => {
              if (typeof value === "string") return value;
              if (value instanceof Error) return `${value.name}: ${value.message}`;
              try {
                return JSON.stringify(value);
              } catch {
                return String(value);
              }
            })
            .join(" ")
        );

        if (message.includes("[backend-request]")) return;

        appendMiddlewareLogEntry({
          type: "error",
          level,
          action: "console",
          error: message,
        });
      } catch {
        // Never let logging break the app.
      }
    };
  }
}
