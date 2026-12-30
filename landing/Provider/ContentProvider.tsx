"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
  useMemo,
} from "react";
import contentConfig, { Locale, ContentConfig, DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/config";
import { fetchWebsiteConfigs } from "@/apis/cms/websiteConfigsApis";
import type { WebsiteConfigsMap } from "@/app/api/cms/website-configs/websiteConfigsService";

/**
 * Deep-merge dynamic CMS content into the static fallback content.
 * - Plain objects are merged recursively.
 * - Arrays and primitives in `override` replace those in `base`.
 * - `undefined` values in `override` are ignored so the fallback is preserved.
 */
function deepMerge<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (Array.isArray(override)) return override as unknown as T;
  if (typeof override !== "object") return override as T;
  if (typeof base !== "object" || base === null || Array.isArray(base)) {
    return override as T;
  }

  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override as Record<string, unknown>)) {
    result[key] = deepMerge((base as Record<string, unknown>)[key], value);
  }
  return result as T;
}

/**
 * Merge the CMS `website_configs` map into a `ContentConfig` instance.
 * Each top-level slug overrides the corresponding section by deep-merging.
 * Sections not present in the API are left as the static fallback.
 */
function mergeContentWithRemote(
  baseContent: ContentConfig,
  remoteConfigs: WebsiteConfigsMap
): ContentConfig {
  if (!remoteConfigs || Object.keys(remoteConfigs).length === 0) {
    return baseContent;
  }

  const merged: Record<string, unknown> = { ...baseContent };
  for (const [slug, value] of Object.entries(remoteConfigs)) {
    if (slug in merged) {
      merged[slug] = deepMerge(merged[slug], value);
    }
  }
  return merged as unknown as ContentConfig;
}

interface ContentContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  content: ContentConfig;
  t: (
    section: keyof ContentConfig,
    path: string,
    replacements?: Record<string, string | number>
  ) => any;
}

const ContentContext = createContext<ContentContextType | undefined>(undefined);

interface ContentProviderProps {
  children: ReactNode;
  defaultLocale?: Locale;
}

// LocalStorage key for persisting locale
const LOCALE_STORAGE_KEY = "app-locale";

// Function to detect locale from browser/system
function detectLocale(): Locale {
  // Check if locale switcher is enabled via environment variable
  const isLocaleSwitcherEnabled = process.env.NEXT_PUBLIC_ENABLE_LOCALE_SWITCHER === "true";

  // Check localStorage first
  if (typeof window !== "undefined") {
    const storedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (storedLocale && SUPPORTED_LOCALES.includes(storedLocale as Locale)) {
      return storedLocale as Locale;
    }

    // Detect from browser language only if locale switcher is enabled
    if (isLocaleSwitcherEnabled) {
      const browserLang = navigator.language || (navigator as any).userLanguage;
      if (browserLang) {
        // Extract language code (e.g., "en-US" -> "en")
        const langCode = browserLang.split("-")[0].toLowerCase();
        if (SUPPORTED_LOCALES.includes(langCode as Locale)) {
          return langCode as Locale;
        }
      }
    }
  }

  return DEFAULT_LOCALE;
}

export function getTranslation(
  content: ContentConfig,
  section: keyof ContentConfig,
  path: string,
  replacements?: Record<string, string | number>
): any {
  const sectionContent = content[section];
  if (!sectionContent) {
    return path;
  }

  const keys = path.split(".");
  let value: any = sectionContent;

  for (const key of keys) {
    if (value && typeof value === "object" && key in value) {
      value = value[key as keyof typeof value];
    } else {
      return path;
    }
  }

  if (typeof value === "string" && replacements) {
    let result = value;
    for (const [key, replacement] of Object.entries(replacements)) {
      result = result.replace(new RegExp(`\\{${key}\\}`, "g"), String(replacement));
    }
    return result;
  }

  return value;
}

export function ContentProvider({ children, defaultLocale }: ContentProviderProps) {
  // Initialize locale from detection or default
  const [locale, setLocaleState] = useState<Locale>(() => defaultLocale ?? DEFAULT_LOCALE);

  // Dynamic content from CMS, merged with static JSON fallback below.
  const [remoteConfigs, setRemoteConfigs] = useState<WebsiteConfigsMap>({});

  const content = useMemo(
    () => mergeContentWithRemote(contentConfig[locale], remoteConfigs),
    [locale, remoteConfigs]
  );

  // Fetch CMS-driven content once on mount. Failures are handled inside the
  // fetcher and result in an empty map so the static JSON fallback is used.
  useEffect(() => {
    let cancelled = false;
    fetchWebsiteConfigs().then((configs) => {
      if (!cancelled) setRemoteConfigs(configs);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Update locale and persist to localStorage
  const setLocale = useCallback((newLocale: Locale) => {
    if (!SUPPORTED_LOCALES.includes(newLocale)) {
      newLocale = DEFAULT_LOCALE;
    }
    setLocaleState(newLocale);
    if (typeof window !== "undefined") {
      localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
      // Update HTML lang attribute
      document.documentElement.lang = newLocale;
    }
  }, []);

  // Initialize locale on mount and update HTML lang attribute
  useEffect(() => {
    if (typeof window === "undefined") return;

    const detectedLocale = detectLocale();
    if (detectedLocale !== locale) {
      setLocaleState(detectedLocale);
    }
    // Update HTML lang attribute
    document.documentElement.lang = locale;
  }, [locale]); // Only run on mount

  // Update HTML lang attribute when locale changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  /**
   * Translation function that retrieves content from the config
   */
  const t = useCallback(
    (
      section: keyof ContentConfig,
      path: string,
      replacements?: Record<string, string | number>
    ): any => getTranslation(content, section, path, replacements),
    [content]
  );

  return (
    <ContentContext.Provider value={{ locale, setLocale, content, t }}>
      {children}
    </ContentContext.Provider>
  );
}

export function useContent() {
  const context = useContext(ContentContext);
  if (context === undefined) {
    return {
      locale: DEFAULT_LOCALE,
      setLocale: () => {},
      content: contentConfig[DEFAULT_LOCALE],
      t: (
        section: keyof ContentConfig,
        path: string,
        replacements?: Record<string, string | number>
      ) => getTranslation(contentConfig[DEFAULT_LOCALE], section, path, replacements),
    } as ContentContextType;
  }
  return context;
}
