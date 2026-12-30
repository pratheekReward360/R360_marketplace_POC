export function unwrapEntity<T extends Record<string, any>>(entity: any): T {
  if (!entity || typeof entity !== "object") return {} as T;
  return entity as T;
}

export function unwrapRelation<T = any>(relation: any): T[] {
  if (Array.isArray(relation)) return relation as T[];
  return [];
}

export function mediaUrl(field: any): string {
  if (!field) return "";

  if (typeof field?.url === "string" && field.url) return field.url;

  if (Array.isArray(field)) {
    const first = field[0];
    return first?.url || "";
  }

  return "";
}

/** Prefer the original upload, then the largest generated format. */
export function mediaHighestQualityUrl(field: any): string {
  const base = mediaUrl(field);
  if (base) return base;

  const formats = unwrapEntity<any>(field)?.formats;
  if (!formats || typeof formats !== "object") return "";

  const fallbackOrder = [
    "original",
    "xxlarge",
    "xlarge",
    "large",
    "medium",
    "small",
    "thumbnail",
  ] as const;

  for (const size of fallbackOrder) {
    if (formats[size]?.url) return formats[size].url;
  }

  return "";
}

export function mediaBestFormatUrl(
  field: any,
  preferredSize: "thumbnail" | "small" | "medium" | "large" = "medium"
): string {
  const attrs = unwrapEntity<any>(field);
  const formats = attrs?.formats;
  const base = mediaUrl(field);

  if (!formats || typeof formats !== "object") return base;

  if (formats[preferredSize]?.url) return formats[preferredSize].url;

  const fallbackOrder: string[] =
    preferredSize === "large"
      ? ["large", "medium", "small", "thumbnail"]
      : preferredSize === "medium"
        ? ["medium", "large", "small", "thumbnail"]
        : preferredSize === "small"
          ? ["small", "medium", "thumbnail", "large"]
          : ["thumbnail", "small", "medium", "large"];

  for (const size of fallbackOrder) {
    if (formats[size]?.url) return formats[size].url;
  }

  return base;
}

export function pickFirst<T = any>(items: T[]): T | undefined {
  return Array.isArray(items) && items.length > 0 ? items[0] : undefined;
}

export function toCmsAbsoluteUrl(baseUrl: string, url?: string): string {
  if (!url) return "";
  return url.startsWith("http") ? url : `${baseUrl}${url}`;
}
