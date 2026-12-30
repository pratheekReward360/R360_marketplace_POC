import { UndefinedInitialDataOptions, useQuery } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { createQueryKey } from "@/apis/utils";
import { cmsGetWebsiteConfigs } from "@/app/actions/cmsData";
import type { WebsiteConfigsMap } from "@/app/api/cms/website-configs/websiteConfigsService";

/**
 * In-memory cache so multiple components / providers fetching at app start
 * share the same in-flight request and resolved value.
 *
 * This is intentionally module-level: it lives for the lifetime of the JS
 * runtime (i.e. the current page session) and is invalidated by a hard reload.
 */
let cachedConfigs: WebsiteConfigsMap | undefined;
let inFlight: Promise<WebsiteConfigsMap> | undefined;

/**
 * Fetch the CMS website configs via Server Action (no `/api/cms` XHR).
 * Subsequent calls return the cached value.
 */
export async function fetchWebsiteConfigs(): Promise<WebsiteConfigsMap> {
  if (cachedConfigs) return cachedConfigs;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      const data = (await cmsGetWebsiteConfigs()) ?? {};
      cachedConfigs = data;
      return data;
    } catch {
      cachedConfigs = undefined;
      return {};
    } finally {
      inFlight = undefined;
    }
  })();

  return inFlight;
}

export function getWebsiteConfigsQueryKey() {
  return createQueryKey("getWebsiteConfigs");
}

export function useGetWebsiteConfigs(
  options?: Omit<UndefinedInitialDataOptions<WebsiteConfigsMap>, "queryKey" | "queryFn">
) {
  return useQuery<WebsiteConfigsMap>({
    queryKey: getWebsiteConfigsQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    queryFn: fetchWebsiteConfigs,
    ...options,
  });
}
