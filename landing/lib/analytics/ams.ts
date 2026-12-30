"use client";

import { RudderAnalytics } from "@rudderstack/analytics-js";
import type { ApiObject, IdentifyTraits, LoadOptions } from "@rudderstack/analytics-js";
import { getAnalyticsUserContext } from "@/lib/analytics/userContext";
import { sha256Hex } from "@/lib/analytics/hash";
import { gaIdentify, gaPage, gaReset, gaTrack, initGA } from "@/lib/analytics/ga";

declare global {
  interface Window {
    __ams_instance__?: RudderAnalytics;
  }
}

function isBrowser() {
  return typeof window !== "undefined";
}

function isEnabled() {
  const enabledFlag = process.env.NEXT_PUBLIC_AMS_ENABLED;
  if (enabledFlag && enabledFlag.toLowerCase() === "false") return false;
  const writeKey = process.env.NEXT_PUBLIC_AMS_WRITE_KEY;
  const dataPlaneUrl = process.env.NEXT_PUBLIC_AMS_DATA_PLANE_URL;
  return Boolean(writeKey && dataPlaneUrl);
}

function getConfig() {
  return {
    writeKey: process.env.NEXT_PUBLIC_AMS_WRITE_KEY || "",
    dataPlaneUrl: process.env.NEXT_PUBLIC_AMS_DATA_PLANE_URL || "",
    logLevel: process.env.NEXT_PUBLIC_AMS_LOG_LEVEL,
  };
}

export function getAMS(): RudderAnalytics | null {
  if (!isBrowser() || !isEnabled()) return null;
  return window.__ams_instance__ ?? null;
}

export function initAMS(): RudderAnalytics | null {
  if (!isBrowser()) return null;
  if (!isEnabled()) return null;

  if (window.__ams_instance__) return window.__ams_instance__;

  const { writeKey, dataPlaneUrl, logLevel } = getConfig();

  const analytics = new RudderAnalytics();
  const loadOptions: LoadOptions = {
    logLevel: (logLevel as LoadOptions["logLevel"]) || "ERROR",
  };

  analytics.load(writeKey, dataPlaneUrl, loadOptions);
  window.__ams_instance__ = analytics;

  initGA();

  return analytics;
}

export function amsPage(category: string, name: string, properties?: ApiObject) {
  const analytics = initAMS();
  const user_context = getAnalyticsUserContext();
  const user_context_api = JSON.parse(JSON.stringify(user_context)) as ApiObject;
  const mergedProperties: ApiObject = {
    ...(properties || {}),
    user_context: user_context_api,
  };

  gaPage(category, name, mergedProperties);
  if (!analytics) return;

  analytics.page(category, name, mergedProperties);
}

export function amsTrack(event: string, properties?: ApiObject) {
  const analytics = initAMS();
  const user_context = getAnalyticsUserContext();
  const user_context_api = JSON.parse(JSON.stringify(user_context)) as ApiObject;
  const mergedProperties: ApiObject = {
    ...(properties || {}),
    user_context: user_context_api,
  };

  gaTrack(event, mergedProperties);
  if (!analytics) {
    return;
  }

  analytics.track(event, mergedProperties);
}

export function amsIdentify(userId: string, traits?: IdentifyTraits) {
  const analytics = initAMS();
  if (!analytics) {
    gaIdentify(userId, traits);
    return;
  }

  // Hash common PII keys in traits before sending
  const t = (traits || {}) as Record<string, unknown>;
  const hashedTraits: Record<string, unknown> = { ...t };
  if (typeof userId === "string" && userId.trim()) {
    hashedTraits["pci_sha256"] = sha256Hex(userId.trim());
  }
  for (const key of ["email", "phone", "mobile", "firstName", "lastName", "name"]) {
    const v = t[key];
    const compressedKey =
      key === "email"
        ? "el"
        : key === "phone"
          ? "pe"
          : key === "firstName"
            ? "fne"
            : key === "lastName"
              ? "lne"
              : key;
    if (typeof v === "string" && v.trim()) {
      hashedTraits[`${compressedKey}_sha256`] = sha256Hex(v.trim().toLowerCase());
      delete hashedTraits[compressedKey];
    }
  }

  gaIdentify(userId, hashedTraits as IdentifyTraits);
  analytics.identify(userId, hashedTraits as IdentifyTraits);
}

export function amsReset() {
  const analytics = getAMS();
  gaReset();
  if (!analytics) {
    return;
  }
  analytics.reset();
}
