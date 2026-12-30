"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";

/** How long the "Redirecting to ..." message stays before the other platform opens. */
const REDIRECT_DELAY_MS = 3000;
/** If the other platform has not opened by then, take the screen away so the page is usable again. */
const GIVE_UP_MS = 15000;

interface Platform {
  label: string;
  /** Full path to open, base path included. */
  href: string;
}

/** Shows "Redirecting to ..." for a moment, then opens another platform with a full page load. */
export function usePlatformRedirection() {
  const [platform, setPlatform] = useState<Platform | null>(null);

  const redirectToPlatform = useCallback((next: Platform) => setPlatform(next), []);

  useEffect(() => {
    if (!platform) return;
    const open = setTimeout(() => window.location.assign(platform.href), REDIRECT_DELAY_MS);
    const giveUp = setTimeout(() => setPlatform(null), REDIRECT_DELAY_MS + GIVE_UP_MS);
    return () => {
      clearTimeout(open);
      clearTimeout(giveUp);
    };
  }, [platform]);

  // Coming back with the browser's Back button can restore this page as it was left.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setPlatform(null);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const platformOverlay = platform
    ? createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-busy
          aria-label={`Redirecting to ${platform.label}`}
        >
          <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-white px-6 py-10 text-center shadow-xl">
            <Loader2 className="h-10 w-10 shrink-0 animate-spin text-[#97144D]" aria-hidden />
            <div className="space-y-2">
              <p className="text-base font-semibold text-neutral-900">
                Redirecting to {platform.label}...
              </p>
              <p className="text-sm text-neutral-500">
                Please wait while we take you to {platform.label}.
              </p>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return { redirectToPlatform, platformOverlay };
}
