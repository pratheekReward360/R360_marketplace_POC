"use client";

import { useEffect } from "react";
import { useOrientationLock } from "@/hooks/useOrientationLock";

const MOBILE_BREAKPOINT = 768;

/**
 * Locks screen orientation to portrait on all mobile devices.
 * Uses Screen Orientation API when available; falls back to CSS rotation
 * when device is in landscape (e.g. Safari, or when API requires fullscreen).
 */
export default function OrientationLock({ children }: { children: React.ReactNode }) {
  const shouldApplyCssFallback = useOrientationLock();

  // Try Screen Orientation API on mobile (may prevent landscape entirely)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    if (!isMobile) return;

    const orientation = screen.orientation;
    if (!(orientation as any)?.lock) return;

    (orientation as any).lock("portrait").catch(() => {
      // API failed (e.g. requires fullscreen, or Safari) - CSS fallback will handle it
    });

    return () => {
      try {
        orientation.unlock();
      } catch {
        // Ignore unlock errors
      }
    };
  }, []);

  // Prevent body scroll when using CSS fallback (rotated overlay)
  useEffect(() => {
    if (shouldApplyCssFallback) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [shouldApplyCssFallback]);

  // When in landscape on mobile while logged in, rotate content to maintain portrait view
  if (shouldApplyCssFallback) {
    return (
      <div
        className="orientation-lock-portrait"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          width: "100vh",
          height: "100vw",
          transform: "translate(-50%, -50%) rotate(-90deg)",
          overflowX: "hidden",
          overflowY: "auto",
          zIndex: 9999,
          backgroundColor: "var(--background, #fff)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    );
  }

  return <>{children}</>;
}
