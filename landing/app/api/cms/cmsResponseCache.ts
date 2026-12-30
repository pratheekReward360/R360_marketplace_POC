import { createHash } from "node:crypto";
import { getRedisClient } from "@/app/api/redis";

const CMS_CACHE_PREFIX = "cms:response:";

/** Default 7 days — stale entries are served when CMS is down. */
const DEFAULT_TTL_SECONDS = Number(process.env.CMS_RESPONSE_CACHE_TTL_SECONDS) || 60 * 60 * 24 * 7;

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

/** Shared Redis key for a CMS endpoint + request parameters (all users). */
export function buildCmsCacheKey(namespace: string, params?: Record<string, unknown>): string {
  if (!params || Object.keys(params).length === 0) {
    return namespace;
  }
  const hash = createHash("sha256").update(stableStringify(params)).digest("hex").slice(0, 20);
  return `${namespace}:${hash}`;
}

function fullRedisKey(cacheKey: string): string {
  return `${CMS_CACHE_PREFIX}${cacheKey}`;
}

function shouldPersistResult(result: unknown): boolean {
  if (result === undefined) return false;
  if (
    result &&
    typeof result === "object" &&
    "data" in result &&
    Array.isArray((result as { data: unknown }).data) &&
    (result as { data: unknown[] }).data.length === 0
  ) {
    return false;
  }
  return true;
}

async function readCached<T>(cacheKey: string): Promise<T | null> {
  try {
    const raw = await getRedisClient().get(fullRedisKey(cacheKey));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (error) {
    console.error(`[cmsResponseCache] Redis read failed for ${cacheKey}`, error);
    return null;
  }
}

async function writeCached(cacheKey: string, value: unknown, ttlSeconds: number): Promise<void> {
  try {
    await getRedisClient().set(fullRedisKey(cacheKey), JSON.stringify(value), "EX", ttlSeconds);
  } catch (error) {
    console.error(`[cmsResponseCache] Redis write failed for ${cacheKey}`, error);
  }
}

async function applyRefreshStale<T>(
  stale: T,
  refreshStale: ((stale: T) => Promise<T>) | undefined,
  cacheKey: string
): Promise<T> {
  if (!refreshStale) return stale;
  try {
    return await refreshStale(stale);
  } catch (refreshError) {
    console.error(
      `[cmsResponseCache] LMS refresh failed for "${cacheKey}", using cached LMS data`,
      refreshError
    );
    return stale;
  }
}

/**
 * Fetch CMS-backed data with a shared Redis cache:
 * - Default: always fetch fresh, store in Redis; on failure serve last successful cache.
 * - preferCache: Redis GET first; on hit skip CMS/ES (optionally refresh LMS via refreshStale).
 */
export async function withCmsCache<T>(
  cacheKey: string,
  fetcher: () => Promise<T>,
  options?: {
    ttlSeconds?: number;
    preferCache?: boolean;
    refreshStale?: (stale: T) => Promise<T>;
  }
): Promise<T> {
  const ttlSeconds = options?.ttlSeconds ?? DEFAULT_TTL_SECONDS;

  if (options?.preferCache) {
    const cached = await readCached<T>(cacheKey);
    if (cached !== null) {
      return applyRefreshStale(cached, options.refreshStale, cacheKey);
    }
  }

  try {
    const fresh = await fetcher();
    if (shouldPersistResult(fresh)) {
      await writeCached(cacheKey, fresh, ttlSeconds);
    }
    return fresh;
  } catch (error) {
    const stale = await readCached<T>(cacheKey);
    if (stale !== null) {
      console.warn(
        `[cmsResponseCache] CMS fetch failed for "${cacheKey}", serving stale cache`,
        summarizeCmsFetchError(error)
      );
      return applyRefreshStale(stale, options?.refreshStale, cacheKey);
    }
    throw error;
  }
}

function summarizeCmsFetchError(error: unknown): Record<string, unknown> {
  if (!error || typeof error !== "object") {
    return { message: String(error) };
  }

  const err = error as {
    message?: string;
    code?: string;
    name?: string;
    response?: { status?: number; data?: unknown };
    config?: { url?: string; baseURL?: string; method?: string };
  };

  return {
    name: err.name,
    message: err.message,
    code: err.code,
    method: err.config?.method,
    url: err.config?.url ? `${err.config.baseURL ?? ""}${err.config.url}` : undefined,
    httpStatus: err.response?.status,
    responseData: err.response?.data,
  };
}
