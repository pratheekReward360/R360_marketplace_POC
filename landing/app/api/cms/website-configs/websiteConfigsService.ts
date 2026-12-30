import axios, { AxiosResponse } from "axios";
import qs from "qs";
import { HttpsProxyAgent } from "https-proxy-agent";
import { serverConfig } from "@/lib/serverConfig";
import { CmsPaths } from "@/lib/constants";
import { withCmsCache } from "@/app/api/cms/cmsResponseCache";
import { attachBackendRequestLogging } from "@/lib/backendRequestLogger";

/**
 * Service for fetching CMS-driven website content (a.k.a. `website_configs`).
 *
 * This content is the dynamic counterpart of the static JSON files under
 * `config/locales/<locale>/*.json`. Each entry in the API response is keyed by
 * a `slug` (e.g. `About-us`, `Cart`) which maps 1:1 to a static JSON file name.
 *
 * The static JSON files act as a fallback used during SSR and when the API is
 * unreachable, while this service provides the latest, editable content from
 * the CMS at runtime.
 */

const HTTPS_PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || undefined;
const proxyConfig: any = HTTPS_PROXY
  ? {
      proxy: false,
      httpsAgent: new HttpsProxyAgent(HTTPS_PROXY),
    }
  : {};

const axiosClient = axios.create({
  ...proxyConfig,
  baseURL: serverConfig().CMS_BASE_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
    "x-api-key": serverConfig().CMS_API_KEY,
    "x-request-type": "common",
    Authorization: `Bearer ${serverConfig().CMS_PRODUCTS_AUTH_TOKEN}`,
  },
});

attachBackendRequestLogging(axiosClient, "CMS-website-configs");

function paramsSerializer(params: any): string {
  return qs.stringify(params, { arrayFormat: "indices", encode: false });
}

export type WebsiteConfigSection = Record<string, unknown>;

/** Map of normalized slug (lowercase) -> section content. */
export type WebsiteConfigsMap = Record<string, WebsiteConfigSection>;

interface WebsiteConfigEntry {
  id: number;
  name?: string;
  slug?: string;
  isActive?: boolean | null;
  value?: WebsiteConfigSection;
  html_value?: string | null;
}

/** Slugs that normalize to a different `ContentConfig` key. */
const CONFIG_KEY_ALIASES: Record<string, string> = {
  "order-overrides": "order_overrides",
};

/**
 * Normalize a CMS slug to match our static JSON section keys.
 *
 * Static keys are strict kebab-case lowercase (e.g. "about-us",
 * "privacy-policy", "order-history"). CMS editors may enter slugs as
 * "About-us", "PrivacyPolicy", "Privacy_Policy", "privacy policy", etc.
 *
 * This function converts any of those variants into kebab-case lowercase
 * so they map deterministically onto the `ContentConfig` keys.
 */
function normalizeSlug(slug: string | undefined): string | undefined {
  if (!slug || typeof slug !== "string") return undefined;
  return (
    slug
      .trim()
      // camelCase / PascalCase -> hyphenated (e.g. "PrivacyPolicy" -> "Privacy-Policy")
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      // any whitespace or underscore runs -> single hyphen
      .replace(/[\s_]+/g, "-")
      // collapse repeated hyphens
      .replace(/-+/g, "-")
      // trim leading/trailing hyphens
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
  );
}

function resolveConfigKey(entry: WebsiteConfigEntry): string | undefined {
  const normalized = normalizeSlug(entry.slug ?? entry.name);
  if (!normalized) return undefined;
  return CONFIG_KEY_ALIASES[normalized] ?? normalized;
}

function mapEntriesToConfigMap(entries: WebsiteConfigEntry[]): WebsiteConfigsMap {
  const result: WebsiteConfigsMap = {};

  for (const entry of entries) {
    if (!entry) continue;
    if (entry.isActive === false) continue;

    const configKey = resolveConfigKey(entry);
    if (!configKey) continue;

    const value = entry.value;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;

    result[configKey] = entry.html_value ? { ...value, html_value: entry.html_value } : value;
  }

  return result;
}

async function fetchAllWebsiteConfigEntries(): Promise<WebsiteConfigEntry[]> {
  const entries: WebsiteConfigEntry[] = [];
  let page = 1;
  let pageCount = 1;

  while (page <= pageCount) {
    const response = await axiosClient.get<any, AxiosResponse<any>>(CmsPaths.WEBSITE_CONFIGS_PATH, {
      params: {
        populate: "*",
        pagination: {
          page,
          pageSize: 100,
        },
      },
      paramsSerializer,
    });

    const pageEntries = Array.isArray(response.data?.data) ? response.data.data : [];
    entries.push(...pageEntries);
    pageCount = response.data?.meta?.pagination?.pageCount ?? 1;
    page += 1;
  }

  return entries;
}

/**
 * Fetch CMS website configs and return them as a map keyed by normalized slug.
 *
 * Only entries with `isActive !== false` and a non-empty `value` are returned so
 * disabled or empty entries do not override the static fallback content.
 */
export async function getWebsiteConfigs(): Promise<WebsiteConfigsMap> {
  try {
    return await withCmsCache("website-configs", async () => {
      const entries = await fetchAllWebsiteConfigEntries();
      return mapEntriesToConfigMap(entries);
    });
  } catch {
    return {};
  }
}
