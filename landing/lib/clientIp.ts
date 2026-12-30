/** Stamped in `proxy.ts` so Server Actions can read the IP (`headers()` often drops x-forwarded-for). */
export const LMS_CLIENT_IP_HEADER = "x-lms-client-ip";

const IP_HEADER_KEYS = [
  LMS_CLIENT_IP_HEADER,
  "true-client-ip",
  "x-real-ip",
  "x-client-ip",
  "x-forwarded-for",
] as const;

const UNUSABLE_IPS = new Set(["", "unknown", "null", "127.0.0.1", "::1", "0:0:0:0:0:0:0:1", "::ffff:127.0.0.1"]);

function firstHop(value: string): string {
  return value.split(",")[0]?.trim() ?? "";
}

function isUsableIp(value: string): boolean {
  return !UNUSABLE_IPS.has(value.toLowerCase());
}

/** Prefer edge/Akamai headers; skip loopback so LMS does not rate-limit all users as ::1. */
export function resolveClientIp(headers: Headers, fallback?: string | null): string | undefined {
  for (const key of IP_HEADER_KEYS) {
    const raw = headers.get(key);
    if (!raw) continue;
    const ip = firstHop(raw);
    if (isUsableIp(ip)) return ip;
  }

  const extra = fallback?.trim();
  if (extra && isUsableIp(extra)) return extra;
  return undefined;
}

export function applyLmsClientIpHeaders(headers: Headers, clientIp: string): void {
  headers.set("X-Forwarded-For", clientIp);
  headers.set("X-Real-IP", clientIp);
}
