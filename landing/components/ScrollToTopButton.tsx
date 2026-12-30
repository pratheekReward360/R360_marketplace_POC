"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ArrowUp } from "lucide-react";

interface ScrollToTopButtonProps {
  /** Scroll threshold in pixels before showing the button. Default: 300 */
  threshold?: number;
  /** Custom class for the button container */
  className?: string;
}

const OPEN_OVERLAY_SELECTOR =
  '[data-slot="drawer-overlay"][data-state="open"], [data-slot="dialog-overlay"][data-state="open"]';

export function ScrollToTopButton({ threshold = 300, className = "" }: ScrollToTopButtonProps) {
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const [isOverFooter, setIsOverFooter] = useState(false);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsMobile(!mq.matches);
    const handler = () => setIsMobile(!mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      setShowScrollToTop(scrollY > threshold);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [threshold]);

  useEffect(() => {
    const footer = document.getElementById("app-footer");
    if (!footer) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsOverFooter(entry.isIntersecting);
      },
      { threshold: 0, rootMargin: "0px 0px 0px 0px" }
    );

    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  // Hide while drawers/dialogs are open (e.g. Sort, Filters) so they don't overlap controls
  useEffect(() => {
    if (!mounted) return;

    const syncOverlayOpen = () => {
      setIsOverlayOpen(!!document.querySelector(OPEN_OVERLAY_SELECTOR));
    };

    syncOverlayOpen();

    const observer = new MutationObserver(syncOverlayOpen);
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });

    return () => observer.disconnect();
  }, [mounted]);

  const scrollToTop = useCallback(() => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, []);

  if (!showScrollToTop || !mounted || isOverlayOpen || typeof document === "undefined") {
    return null;
  }

  // Over white content: bg #A11450, arrow white. Over footer/other: bg white, arrow #A11450
  const overWhite = !isOverFooter;
  const buttonClasses = overWhite
    ? "bg-[#A11450] text-white hover:bg-[#8a1647]"
    : "bg-white text-[#A11450] border border-neutral-200 hover:bg-neutral-50";
  const arrowClasses = overWhite ? "text-white" : "text-[#A11450]";

  // Mobile: well above bottom bars, safe area. Desktop: bottom-8.
  // right: 1.5rem keeps button fully in viewport (avoids half cut-off on narrow screens)
  const bottomStyle = isMobile
    ? "max(7rem, calc(5.5rem + env(safe-area-inset-bottom, 0px)))"
    : "2rem";

  const button = (
    <button
      onClick={scrollToTop}
      className={`fixed right-6 z-40 rounded-full p-4 shadow-xl transition-all duration-300 hover:scale-110 active:scale-95 group md:right-8 md:p-3 ${buttonClasses} ${className}`}
      style={{
        bottom: bottomStyle,
      }}
      aria-label="Go to top"
    >
      <ArrowUp
        size={24}
        className={`group-hover:-translate-y-1 transition-transform ${arrowClasses}`}
      />
      <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 text-white text-sm rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
        Go to top
        <span className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
      </span>
    </button>
  );

  return createPortal(button, document.body);
}
