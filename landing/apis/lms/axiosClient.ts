import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { lmsProxyAction } from "@/app/actions/lmsProxy";
import { adoptTabId, resolveTabId } from "@/apis/lms/tabId";
import { properPath } from "@/lib/pathUtils";

function buildQueryString(params: unknown): string {
  if (!params || typeof params !== "object") return "";

  // Preserve axios's default/array serialization used across LMS hooks.
  return axios.getUri({ url: "", params }).replace(/^\?/, "");
}

const SKIP_FORWARD_HEADERS = new Set([
  "content-type",
  "content-length",
  "cookie",
  "host",
  "authorization",
  "tabid",
]);

function extractForwardHeaders(config: InternalAxiosRequestConfig): Record<string, string> {
  const forwarded: Record<string, string> = {};
  const source = config.headers;
  if (!source) return forwarded;

  const assign = (key: string, value: unknown) => {
    if (value == null || value === false) return;
    if (SKIP_FORWARD_HEADERS.has(key.toLowerCase())) return;
    forwarded[key] = String(value);
  };

  if (typeof source.forEach === "function") {
    source.forEach((value: string, key: string) => assign(key, value));
  } else {
    for (const [key, value] of Object.entries(source)) {
      assign(key, value);
    }
  }

  return forwarded;
}

let cookieMigrationPromise: Promise<void> | null = null;

export const COOKIE_MIGRATION_KEY = "lmsCookiePathMigrated:v2";

function ensureLmsCookiePathMigrated(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();

  try {
    if (window.sessionStorage.getItem(COOKIE_MIGRATION_KEY) === "1") {
      return Promise.resolve();
    }
  } catch {
    // sessionStorage may be unavailable
  }

  if (!cookieMigrationPromise) {
    cookieMigrationPromise = fetch(properPath("/api/lms/__session_path_migrate"), {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    })
      .catch(() => undefined)
      .then(() => {
        try {
          window.sessionStorage.setItem(COOKIE_MIGRATION_KEY, "1");
        } catch {
          // ignore
        }
      });
  }

  return cookieMigrationPromise;
}

export function getLmsAxiosClient() {
  return axios.create({
    adapter: async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
      await ensureLmsCookiePathMigrated();

      const method = (config.method || "get").toUpperCase();
      const path = config.url || "/";
      const query = buildQueryString(config.params);
      const tabId = resolveTabId();
      const forwardHeaders = extractForwardHeaders(config);

      let body: unknown = config.data;
      if (typeof body === "string") {
        try {
          body = JSON.parse(body);
        } catch {
          // keep raw string
        }
      }

      const result = await lmsProxyAction({
        method,
        path,
        query: query || undefined,
        body: method === "GET" || method === "HEAD" ? undefined : body,
        tabId,
        headers: Object.keys(forwardHeaders).length > 0 ? forwardHeaders : undefined,
      });

      const responseHeaders = new AxiosHeaders(result.headers);

      const responseTabId = responseHeaders.get("tabId") ?? responseHeaders.get("tabid");
      if (typeof responseTabId === "string" && responseTabId && typeof window !== "undefined") {
        adoptTabId(responseTabId);
      }

      const response: AxiosResponse = {
        data: result.data,
        status: result.status,
        statusText: result.statusText,
        headers: responseHeaders,
        config,
        request: {},
      };

      const validateStatus =
        config.validateStatus || ((status: number) => status >= 200 && status < 300);
      if (validateStatus(result.status)) {
        return response;
      }

      throw new AxiosError(
        `Request failed with status code ${result.status}`,
        AxiosError.ERR_BAD_RESPONSE,
        config,
        {},
        response
      );
    },
  });
}
