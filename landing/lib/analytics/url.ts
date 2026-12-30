const SENSITIVE_QUERY_KEYS = new Set([
  "code",
  "state",
  "token",
  "access_token",
  "id_token",
  "refresh_token",
  "authorization",
  "password",
  "otp",
]);

export function sanitizeSearchParams(
  searchParams: URLSearchParams,
  extraSensitiveKeys: string[] = []
): URLSearchParams {
  const sanitized = new URLSearchParams(searchParams.toString());
  for (const key of extraSensitiveKeys) sanitized.delete(key);
  for (const key of Array.from(sanitized.keys())) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
      sanitized.delete(key);
    }
  }
  return sanitized;
}

export function normalizePathTemplate(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const normalized = parts.map((p) => {
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p)) return ":id";
    if (/^[0-9a-f]{16,}$/i.test(p)) return ":id";
    if (/^\d{5,}$/.test(p)) return ":id";
    return p;
  });
  return "/" + normalized.join("/");
}

export function sanitizeUrlString(urlString: string) {
  try {
    const url = new URL(urlString);
    url.search = sanitizeSearchParams(url.searchParams).toString();
    return url.toString();
  } catch {
    return urlString;
  }
}
