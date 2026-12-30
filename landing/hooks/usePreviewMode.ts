import { usePathname } from "next/navigation";

/** True when the current route ends with `/preview` (CMS draft preview). */
export function usePreviewMode(): boolean {
  const pathname = usePathname() ?? "";
  return /\/preview\/?$/.test(pathname);
}

export function withPreviewHref(href: string, isPreview: boolean): string {
  if (!isPreview || !href) return href;
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("#")) {
    return href;
  }

  const [path, query = ""] = href.split("?");
  const clean = path.replace(/\/$/, "");
  if (/\/preview$/i.test(clean)) {
    return query ? `${clean}?${query}` : clean;
  }

  const next = `${clean}/preview`;
  return query ? `${next}?${query}` : next;
}
