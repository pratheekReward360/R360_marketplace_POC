"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useMemo,
  type ReactElement,
  type ReactNode,
} from "react";
import Link from "next/link";
import { DsSkeleton } from "@am92/react-design-system";
import { RiArrowRightSLine } from "@remixicon/react";
import { Typography } from "./typography";
import { Button } from "./ui/button";
import { useLoopingCarousel } from "@/hooks/useLoopingCarousel";

interface LandingPageCarouselProps {
  title: string;
  ctaText: string;
  buttonLink?: string;
  children: ReactNode;
  isLoading?: boolean;
}

export default function LandingPageCarousel({
  title,
  ctaText,
  buttonLink,
  children,
  isLoading = false,
}: LandingPageCarouselProps) {
  const childArray = useMemo(() => Children.toArray(children), [children]);
  const { carouselRef, showArrows, shouldLoop, handleScroll, handleArrowNavigation } =
    useLoopingCarousel(isLoading ? 0 : childArray.length);

  const displayChildren = useMemo(() => {
    if (!shouldLoop || childArray.length <= 1) return childArray;
    return [0, 1, 2].flatMap((set) =>
      childArray.map((child, i) => {
        if (!isValidElement(child)) return child;
        const el = child as ReactElement<{ key?: string }>;
        return cloneElement(el, { key: `loop-${set}-${el.key ?? i}` });
      })
    );
  }, [childArray, shouldLoop]);

  const ButtonComponent = (
    <Button
      id={
        title.toLowerCase().includes("trending")
          ? "trending-products-all-products"
          : title.toLowerCase().includes("curated")
            ? "curated-for-you-all-products"
            : "carousel-view-all"
      }
      variant="outline"
      className="h-8 px-3 border-[#E2E2E2] rounded-sm md:rounded-lg md:h-9 md:px-4 text-[#97144D] bg-[#F9F9F9] text-sm md:text-base"
    >
      {ctaText}
    </Button>
  );

  return (
    <div className="w-full max-w-[1200px] mx-auto px-5 sm:px-0 md:px-0">
      <div className="flex items-center justify-between pb-4 md:pb-[26px] pt-5 md:pt-14">
        {isLoading ? (
          <>
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: { xs: "200px", md: "300px" },
                height: { xs: "28px", md: "36px" },
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: { xs: "80px", md: "100px" },
                height: { xs: "32px", md: "36px" },
                borderRadius: "8px",
              }}
            />
          </>
        ) : (
          <>
            <Typography color="axis-heading" weight="bold" size="xl" className="md:text-3xl">
              {title}
            </Typography>
            {buttonLink ? (
              <Link href={buttonLink} prefetch={false}>
                {ButtonComponent}
              </Link>
            ) : (
              ButtonComponent
            )}
          </>
        )}
      </div>
      <div className="relative">
        <div
          ref={carouselRef}
          onScroll={handleScroll}
          className="overflow-x-auto hide-scrollbar scroll-smooth"
        >
          <div className="flex gap-3 sm:grid sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:flex lg:gap-6 lg:[&>*]:!w-[calc((100%-96px)/5)] lg:[&>*]:flex-none pr-4 sm:pr-0">
            {displayChildren}
          </div>
        </div>
        {showArrows ? (
          <>
            <button
              type="button"
              onClick={() => handleArrowNavigation("left")}
              aria-label="Scroll carousel left"
              className="hidden lg:flex absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
            >
              <RiArrowRightSLine className="h-5 w-5 rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => handleArrowNavigation("right")}
              aria-label="Scroll carousel right"
              className="hidden lg:flex absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
            >
              <RiArrowRightSLine className="h-5 w-5" />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
