"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

type UseLoopingCarouselResult = {
  carouselRef: RefObject<HTMLDivElement | null>;
  showArrows: boolean;
  shouldLoop: boolean;
  handleScroll: () => void;
  handleArrowNavigation: (direction: "left" | "right") => void;
};

export function useLoopingCarousel(itemCount: number): UseLoopingCarouselResult {
  const carouselRef = useRef<HTMLDivElement>(null);
  const jumping = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showArrows, setShowArrows] = useState(false);
  const [shouldLoop, setShouldLoop] = useState(false);

  const normalizeLoopPosition = useCallback(() => {
    const el = carouselRef.current;
    if (!el || !shouldLoop || jumping.current) return;

    const setWidth = el.scrollWidth / 3;
    if (setWidth <= 0) return;

    let nextLeft: number | null = null;
    if (el.scrollLeft < setWidth * 0.5) {
      nextLeft = el.scrollLeft + setWidth;
    } else if (el.scrollLeft >= setWidth * 1.5) {
      nextLeft = el.scrollLeft - setWidth;
    }

    if (nextLeft === null) return;

    jumping.current = true;
    const hadSmoothClass = el.classList.contains("scroll-smooth");
    if (hadSmoothClass) el.classList.remove("scroll-smooth");
    el.scrollLeft = nextLeft;
    if (hadSmoothClass) el.classList.add("scroll-smooth");
    requestAnimationFrame(() => {
      jumping.current = false;
    });
  }, [shouldLoop]);

  const measure = useCallback(() => {
    const el = carouselRef.current;
    if (!el || itemCount <= 1) {
      setShowArrows(false);
      setShouldLoop(false);
      return;
    }

    const oneSetWidth = el.scrollWidth / (shouldLoop ? 3 : 1);
    const overflows = oneSetWidth > el.clientWidth + 1;
    setShowArrows(overflows);
    setShouldLoop(overflows);
  }, [itemCount, shouldLoop]);

  const handleScroll = useCallback(() => {
    if (!shouldLoop || jumping.current) return;

    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      normalizeLoopPosition();
    }, 80);
  }, [normalizeLoopPosition, shouldLoop]);

  const handleArrowNavigation = useCallback((direction: "left" | "right") => {
    const el = carouselRef.current;
    if (!el) return;

    const distance = Math.max(el.clientWidth * 0.85, 280);
    el.scrollBy({
      left: direction === "right" ? distance : -distance,
      behavior: "smooth",
    });
  }, []);

  useLayoutEffect(() => {
    measure();
    const el = carouselRef.current;
    if (!el || !shouldLoop) return;

    const setWidth = el.scrollWidth / 3;
    if (setWidth > 0 && el.scrollLeft < setWidth * 0.5) {
      jumping.current = true;
      el.scrollLeft = setWidth;
      requestAnimationFrame(() => {
        jumping.current = false;
      });
    }
  }, [shouldLoop, itemCount, measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, [measure]);

  return {
    carouselRef,
    showArrows,
    shouldLoop,
    handleScroll,
    handleArrowNavigation,
  };
}

export function loopItems<T>(items: T[], shouldLoop: boolean) {
  if (!shouldLoop || items.length <= 1) {
    return items.map((item, i) => ({ item, key: String(i) }));
  }
  return [0, 1, 2].flatMap((set) => items.map((item, i) => ({ item, key: `${set}-${i}` })));
}
