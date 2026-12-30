"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { amsPage, initAMS } from "@/lib/analytics/ams";
import {
  normalizePathTemplate,
  sanitizeSearchParams,
  sanitizeUrlString,
} from "@/lib/analytics/url";

function getPageCategory(pathname: string) {
  const trimmed = pathname.replace(/^\/+/, "");
  const first = trimmed.split("/")[0];

  return first || "home";
}

export default function PageViewTracker() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();

  const sanitizedSearch = useMemo(() => {
    if (!searchParams) return "";
    const sanitized = sanitizeSearchParams(searchParams);
    const str = sanitized.toString();
    return str;
  }, [searchParams]);

  const relativeUrl = useMemo(
    () => (sanitizedSearch ? `${pathname}?${sanitizedSearch}` : pathname),
    [pathname, sanitizedSearch]
  );

  const lastUrlRef = useRef<string | null>(null);
  const prevUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const runInit = () => initAMS();

    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(runInit, { timeout: 3000 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = window.setTimeout(runInit, 2000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Dedup in case Next triggers re-renders without navigation.
    if (lastUrlRef.current === relativeUrl) return;

    prevUrlRef.current = lastUrlRef.current;
    lastUrlRef.current = relativeUrl;

    const category = getPageCategory(pathname);
    const template = pathname === "/" ? "/" : normalizePathTemplate(pathname);
    const name = template === "/" ? "home" : template;
    const pageUrl = `${window.location.origin}${relativeUrl}`;
    const referrer = document.referrer ? sanitizeUrlString(document.referrer) : undefined;

    amsPage(category, name, {
      page_path: pathname,
      page_template: template,
      page_search: sanitizedSearch || undefined,
      page_title: document.title,
      page_url: pageUrl,
      page_referrer: referrer,
      previous_url: prevUrlRef.current || undefined,
    });
  }, [pathname, relativeUrl, sanitizedSearch]);

  return null;
}
