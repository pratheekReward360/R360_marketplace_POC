import type { ApiObject, IdentifyTraits } from "@rudderstack/analytics-js";
import { sha256Hex } from "@/lib/analytics/hash";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: any[]) => void;
  }
}

function isBrowser() {
  return typeof window !== "undefined";
}

function getEnvFlagTrue(value: string | undefined) {
  if (!value) return false;
  return value.toLowerCase() === "true";
}

function isEnabled() {
  const enabled = getEnvFlagTrue(process.env.NEXT_PUBLIC_GA_ENABLED);
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  return Boolean(enabled && measurementId);
}

function getMeasurementId() {
  return process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";
}

function ensureGtagStub() {
  if (!isBrowser()) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag(...args: any[]) {
      window.dataLayer?.push(args);
    };
}

function toGAParams(properties?: ApiObject) {
  const input = (properties || {}) as Record<string, unknown>;
  const out: Record<string, string | number | boolean> = {};

  for (const [k, v] of Object.entries(input)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      out[k] = v;
      continue;
    }
    if (Array.isArray(v)) {
      const primitives = v.filter(
        (x) => typeof x === "string" || typeof x === "number" || typeof x === "boolean"
      ) as Array<string | number | boolean>;
      if (primitives.length) out[k] = primitives.join(",");
      continue;
    }
    if (typeof v === "object") {
      try {
        const str = JSON.stringify(v);
        // avoid blowing up GA payload sizes; keep small-ish blobs only
        if (str.length <= 1000) out[k] = str;
      } catch {
        // ignore non-serializable values
      }
    }
  }

  return out;
}

export function initGA() {
  if (!isBrowser() || !isEnabled()) return;
  ensureGtagStub();
  const measurementId = getMeasurementId();
  window.gtag?.("js", new Date());
  window.gtag?.("config", measurementId, { send_page_view: false });
}

export function gaPage(category: string, name: string, properties?: ApiObject) {
  if (!isBrowser() || !isEnabled()) return;
  initGA();

  // GA doesn't have category/name for pages; we include them as custom params.
  window.gtag?.("event", "page_view", {
    page_category: category,
    page_name: name,
    ...toGAParams(properties),
  });
}

export function gaTrack(event: string, properties?: ApiObject) {
  if (!isBrowser() || !isEnabled()) return;
  initGA();

  window.gtag?.("event", event, toGAParams(properties));
}

export function gaIdentify(userId: string, traits?: IdentifyTraits) {
  if (!isBrowser() || !isEnabled()) return;
  initGA();

  const measurementId = getMeasurementId();
  const user_id =
    typeof userId === "string" && userId.trim() ? sha256Hex(userId.trim()) : undefined;

  window.gtag?.("config", measurementId, {
    user_id,
    user_properties: toGAParams((traits || {}) as unknown as ApiObject),
  });
}

export function gaReset() {
  if (!isBrowser() || !isEnabled()) return;
  initGA();

  const measurementId = getMeasurementId();
  window.gtag?.("config", measurementId, { user_id: undefined, user_properties: {} });
}
