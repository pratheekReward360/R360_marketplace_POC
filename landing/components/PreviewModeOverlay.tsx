"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye } from "lucide-react";
import { useContent } from "@/Provider/ContentProvider";

interface PreviewModeOverlayProps {
  children: React.ReactNode;
}

export default function PreviewModeOverlay({ children }: PreviewModeOverlayProps) {
  const { t } = useContent();
  const [mounted, setMounted] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      window.scrollBy({ top: e.deltaY, left: e.deltaX, behavior: "auto" });
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartY.current = e.touches[0]?.clientY ?? 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? 0;
      window.scrollBy({ top: touchStartY.current - y, behavior: "auto" });
      touchStartY.current = y;
    };

    const blockInteraction = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("click", blockInteraction, { capture: true });
    el.addEventListener("mousedown", blockInteraction, { capture: true });
    el.addEventListener("mouseup", blockInteraction, { capture: true });
    el.addEventListener("dblclick", blockInteraction, { capture: true });
    el.addEventListener("contextmenu", blockInteraction, { capture: true });

    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("click", blockInteraction, { capture: true });
      el.removeEventListener("mousedown", blockInteraction, { capture: true });
      el.removeEventListener("mouseup", blockInteraction, { capture: true });
      el.removeEventListener("dblclick", blockInteraction, { capture: true });
      el.removeEventListener("contextmenu", blockInteraction, { capture: true });
    };
  }, [mounted]);

  const portalContent = (
    <>
      <div
        ref={overlayRef}
        className="fixed inset-0 z-[10000] cursor-not-allowed bg-transparent"
        aria-hidden="true"
      />

      <div
        className="pointer-events-none fixed top-0 left-0 right-0 z-[10003] flex items-center justify-center gap-3 px-4 sm:gap-3.5 sm:px-6 bg-[#1a0f14] border-b border-[#A11450]/60 shadow-[0_4px_24px_rgba(161,20,80,0.25)] pt-[max(0.75rem,env(safe-area-inset-top))]"
        role="status"
        aria-live="polite"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#A11450]/25 ring-1 ring-[#A11450]/50">
          <Eye className="h-[18px] w-[18px] text-[#fce7f0]" aria-hidden="true" />
        </div>
        <p className="max-w-2xl text-center text-sm font-medium leading-snug text-white sm:text-[15px]">
          <span className="font-semibold text-[#f9a8c4]">
            {t("common", "messages.previewModeLabel")}
          </span>
          <span className="mx-2 hidden text-white/40 sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="block text-white/90 sm:inline">
            {t("common", "messages.previewModeDescription")}
          </span>
        </p>
      </div>
    </>
  );

  return (
    <>
      {mounted && createPortal(portalContent, document.body)}
      <div>{children}</div>
    </>
  );
}
