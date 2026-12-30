"use client";

import { useEffect, useState } from "react";

const MOBILE_BREAKPOINT = 768;

/**
 * Returns whether orientation lock should be active:
 * - Viewport is mobile-sized
 * - Device is in landscape orientation (we force portrait view)
 */
export function useOrientationLock(): boolean {
  const [shouldLock, setShouldLock] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const check = () => {
      const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
      const isLandscape = window.matchMedia("(orientation: landscape)").matches;
      setShouldLock(isMobile && isLandscape);
    };

    check();

    const mql = window.matchMedia("(orientation: landscape)");
    const resizeHandler = () => check();
    mql.addEventListener("change", resizeHandler);
    window.addEventListener("resize", resizeHandler);

    return () => {
      mql.removeEventListener("change", resizeHandler);
      window.removeEventListener("resize", resizeHandler);
    };
  }, []);

  return shouldLock;
}
