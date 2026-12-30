function parseFilenameFromContentDisposition(header: string | null): string | undefined {
  if (!header) return undefined;
  const utf8Match = header.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const quotedMatch = header.match(/filename="([^"]+)"/i);
  if (quotedMatch?.[1]) return quotedMatch[1].trim();
  const plainMatch = header.match(/filename=([^;\n]+)/i);
  return plainMatch?.[1]?.replace(/"/g, "").trim();
}

function toAbsoluteUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${window.location.origin}${path}`;
}

/** Trigger a file download from an in-memory blob (works in most WebViews). */
export function downloadBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();

  window.setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  }, 200);
}

/**
 * Download a URL with session cookies. Uses fetch + blob first; falls back to
 * navigation for native mobile app WebViews that block programmatic downloads.
 */
export async function downloadFromUrl(url: string, fallbackFilename: string): Promise<void> {
  if (typeof window === "undefined") return;

  const absoluteUrl = toAbsoluteUrl(url);

  try {
    const response = await fetch(absoluteUrl, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(`Download failed (${response.status})`);
    }

    const blob = await response.blob();
    const filename =
      parseFilenameFromContentDisposition(response.headers.get("Content-Disposition")) ??
      fallbackFilename;

    downloadBlob(blob, filename);
  } catch {
    window.location.assign(absoluteUrl);
  }
}
