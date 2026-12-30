"use client";

import { useEffect } from "react";
import { properPath } from "@/lib/pathUtils";

/**
 * The original site registers an offline cache (service worker) here and reloads the page when it
 * updates. That reload cancelled clicks on EdgeStore and Edge Rewards 3.0, and the POC does not
 * need offline support, so this only removes the copy that earlier visits installed.
 */
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const landingScope = new URL(properPath("/"), window.location.origin).href;

    void navigator.serviceWorker
      .getRegistrations()
      .then((all) => all.filter((r) => r.scope === landingScope).map((r) => r.unregister()))
      .catch(() => {});
  }, []);

  return null;
}
