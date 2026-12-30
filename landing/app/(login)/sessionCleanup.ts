"use client";

import { COOKIE_MIGRATION_KEY } from "@/apis/lms/axiosClient";
import { TAB_ID_STORAGE_KEY } from "@/apis/lms/tabId";
import {
  IB_SSO_KEY,
  MOBILE_APP_KEY,
  restoreMobileAppContextIfNeeded,
  useAuthStore,
} from "@/app/(login)/authStore";
import { properPath } from "@/lib/pathUtils";
import type { QueryClient } from "@tanstack/react-query";

const USER_LOCAL_STORAGE_KEYS = [MOBILE_APP_KEY, IB_SSO_KEY, "recentSearches"];
const USER_SESSION_STORAGE_KEYS = [
  COOKIE_MIGRATION_KEY,
  "failedOrderReference",
  TAB_ID_STORAGE_KEY,
];

function cookieClearPaths(): string[] {
  const root = properPath("/").replace(/\/+$/, "");

  return [...new Set(["/", root || "/", `${root}/`, `${root}/api/lms`, "/api/lms"])].filter(
    Boolean
  );
}

/** Readable leftovers only — HttpOnly session cookies are cleared by the API. */
const READABLE_SESSION_COOKIE_NAMES = new Set([
  "auth",
  "xsrf-token",
  "session",
  "jsessionid",
  "rsjsessionid",
  "domain",
]);

/**
 * Expires script-readable session cookies. HttpOnly cookies (`auth`, LMS
 * SESSION) are invisible here — `/api/session/clear` handles those.
 * Only touch known session names so bank/domain cookies are left alone.
 */
function clearReadableCookies() {
  if (typeof document === "undefined" || !document.cookie) return;

  const isHttps = window.location.protocol === "https:";
  const paths = cookieClearPaths();

  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0]?.trim();
    if (!name || !READABLE_SESSION_COOKIE_NAMES.has(name.toLowerCase())) continue;

    for (const path of paths) {
      document.cookie = `${name}=; Path=${path}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${
        isHttps ? "; Secure" : ""
      }`;
    }
  }
}

export function clearUserStorage() {
  if (typeof window === "undefined") return;

  for (const key of USER_LOCAL_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }

  for (const key of USER_SESSION_STORAGE_KEYS) {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  }
}

function clearServiceWorkerCaches() {
  if (typeof navigator === "undefined") return;

  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "LOGOUT" });
    }
  } catch {}
}

function clearTabBinding() {
  if (typeof window === "undefined") return;

  window.name = "";
  try {
    sessionStorage.removeItem(TAB_ID_STORAGE_KEY);
  } catch {}
}

/**
 * Wipes the auth cookie, the LMS session cookies and every user-scoped browser
 * storage entry, so an expired session cannot be resurrected on the next page
 * load (which is what made the session-expired modal reappear in a loop).
 */
export async function clearClientSession() {
  try {
    await fetch(properPath("/api/session/clear"), {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    // Best-effort cookie sweep; local storage still cleared below.
  }

  clearReadableCookies();
  clearUserStorage();
}

export async function prepareFreshChannelSession(options?: {
  reason?: string;
  queryClient?: QueryClient;
}) {
  clearServiceWorkerCaches();
  await clearClientSession();
  clearTabBinding();

  try {
    options?.queryClient?.clear();
  } catch {}

  useAuthStore.setState({
    isLoggedIn: false,
    isIbSsoLogin: false,
    isInMobileApp: false,
    isLoggingIn: true,
  });

  restoreMobileAppContextIfNeeded();
}
