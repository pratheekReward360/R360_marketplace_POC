"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { EmblaCarouselType } from "embla-carousel";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "@/components/ImageWithFallback";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/typography";
import { useContent } from "@/Provider/ContentProvider";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { cn, formatPoints } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

export interface CarouselItemContent {
  id: number;
  title: string;
  image: string;
  link?: string;
  points?: number;
  isVoucher?: boolean;
}

interface CircularCarouselProps {
  items?: CarouselItemContent[];
  autoplayInterval?: number;
  scrollDuration?: number;
  onActiveChange?: (item: CarouselItemContent | null) => void;
  onItemClick?: (item: CarouselItemContent) => void;
  headerTitle?: string;
  headerTextColour?: string;
  paused?: boolean;
  showItemPoints?: boolean;
  showNavArrows?: boolean;
}

function DealVoucherCard({
  title,
  image,
  className,
}: {
  title: string;
  image: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative w-[11.5rem] h-[7.25rem] sm:w-[13.5rem] sm:h-[8.5rem] md:w-[17.5rem] md:h-[11rem]",
        "rounded-xl overflow-hidden bg-white",
        "shadow-[0_2px_4px_rgba(0,0,0,0.08),0_6px_12px_rgba(15,23,42,0.12)]",
        "ring-1 ring-black/[0.04]",
        "translate-y-[-1px]",
        className
      )}
    >
      {/* Soft top highlight for raised/3D feel */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/80 to-transparent z-[1]" />
      <Image
        src={image}
        alt={title}
        fill
        sizes="(max-width: 640px) 184px, (max-width: 768px) 216px, 280px"
        className="object-contain p-3 sm:p-4"
        priority
      />
    </div>
  );
}

export default function CircularCarousel({
  items,
  autoplayInterval = 5000,
  scrollDuration = 25,
  onActiveChange,
  onItemClick,
  headerTitle,
  headerTextColour = "#A11450",
  paused = false,
  showItemPoints = false,
  showNavArrows = true,
}: CircularCarouselProps) {
  const { t } = useContent();
  const isMobile = useIsMobile();
  const [api, setApi] = useState<CarouselApi | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedSnap, setSelectedSnap] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const autoplayRootRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Use provided items or default items only if items is undefined (not empty array)
  const displayItems = useMemo(() => (items !== undefined ? items : []), [items]);
  const displayTitle = headerTitle || t("landing-page", "circularCarousel.defaultTitle");

  // Duplicate items to ensure smooth looping
  const loopedItems = useMemo(() => {
    if (displayItems.length === 0) return [];
    let duplicated = [...displayItems];
    while (duplicated.length < 6) {
      duplicated = [...duplicated, ...displayItems];
    }
    return duplicated;
  }, [displayItems]);

  const plugin = useRef(
    Autoplay({
      delay: autoplayInterval,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
      rootNode: () => autoplayRootRef.current,
    })
  );

  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;

  const loopedItemsRef = useRef(loopedItems);
  loopedItemsRef.current = loopedItems;

  const displayItemsRef = useRef(displayItems);
  displayItemsRef.current = displayItems;

  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  useEffect(() => {
    if (!api) return;
    const guardPaused = () => {
      if (pausedRef.current) plugin.current.stop();
    };

    if (paused) {
      plugin.current.stop();
    } else {
      plugin.current.play();
    }

    api.on("autoplay:play", guardPaused);
    return () => {
      api.off("autoplay:play", guardPaused);
    };
  }, [api, paused]);

  const stopAutoplayForManualNav = useCallback(() => {
    plugin.current.stop();
  }, []);

  const handlePrev = useCallback(() => {
    stopAutoplayForManualNav();
    api?.scrollPrev();
  }, [api, stopAutoplayForManualNav]);

  const handleNext = useCallback(() => {
    stopAutoplayForManualNav();
    api?.scrollNext();
  }, [api, stopAutoplayForManualNav]);

  const tweenScale = useCallback((emblaApi: EmblaCarouselType) => {
    const engine = emblaApi.internalEngine();
    const scrollProgress = emblaApi.scrollProgress();
    const mobile = isMobileRef.current;

    if (!engine.slideRegistry) return;

    emblaApi.scrollSnapList().forEach((scrollSnap, snapIndex) => {
      let diffToTarget = scrollSnap - scrollProgress;
      const slidesInSnap = engine.slideRegistry[snapIndex];

      if (!slidesInSnap) return;

      slidesInSnap.forEach((slideIndex) => {
        if (engine.options.loop && engine.slideLooper?.loopPoints) {
          engine.slideLooper.loopPoints.forEach((loopItem) => {
            const target = loopItem.target();
            if (slideIndex === loopItem.index && target !== 0) {
              const sign = Math.sign(target);
              if (sign === -1) diffToTarget = scrollSnap - (1 + scrollProgress);
              if (sign === 1) diffToTarget = scrollSnap + (1 - scrollProgress);
            }
          });
        }

        // Sharper falloff so side items clearly recede
        const falloff = mobile ? 2.2 : 1.8;
        const tweenValue = 1 - Math.abs(diffToTarget * falloff);
        const clampedTween = Math.max(0, Math.min(1, tweenValue));

        // Mobile: gentler scale so cards don't collide; desktop keeps a mild pop
        const scale = mobile
          ? 0.78 + clampedTween * 0.22 // 0.78 (side) -> 1.0 (center)
          : 0.62 + clampedTween * 0.4; // 0.62 (side) -> 1.02 (center)

        // Dim previous / next so the active item (and arrows) stand out
        const opacity = mobile
          ? 0.28 + clampedTween * 0.72 // 0.28 -> 1.0
          : 0.32 + clampedTween * 0.68; // 0.32 -> 1.0

        const zIndex = Math.round(clampedTween * 10);

        const slideNodes = emblaApi.slideNodes();
        const slideNode = slideNodes[slideIndex];
        if (!slideNode) return;

        const innerContent = slideNode.querySelector(".slide-inner") as HTMLElement;

        if (innerContent) {
          innerContent.style.transform = `scale(${scale})`;
          innerContent.style.opacity = `${opacity}`;
          innerContent.style.zIndex = `${zIndex}`;
        }
      });
    });
  }, []);

  useEffect(() => {
    if (!api) return;

    const snapToActiveItem = (): CarouselItemContent | null => {
      const rawIndex = api.selectedScrollSnap();
      const looped = loopedItemsRef.current;
      const displays = displayItemsRef.current;
      if (!displays.length) return null;

      const atSlide = looped[rawIndex];
      if (atSlide) return atSlide;

      const mod = rawIndex % displays.length;
      return displays[mod] ?? null;
    };

    const syncFromSnap = () => {
      const rawIndex = api.selectedScrollSnap();
      setSelectedSnap(rawIndex);
      setCanScrollPrev(api.canScrollPrev());
      setCanScrollNext(api.canScrollNext());

      const active = snapToActiveItem();
      if (active) {
        setCurrentIndex(active.id);
        onActiveChangeRef.current?.(active);
      } else {
        onActiveChangeRef.current?.(null);
      }
    };

    const onScrollTween = () => tweenScale(api);

    tweenScale(api);
    api.on("reInit", onScrollTween);
    api.on("scroll", onScrollTween);
    api.on("reInit", syncFromSnap);
    api.on("select", syncFromSnap);
    api.on("settle", syncFromSnap);

    syncFromSnap();

    return () => {
      api.off("reInit", onScrollTween);
      api.off("scroll", onScrollTween);
      api.off("reInit", syncFromSnap);
      api.off("select", syncFromSnap);
      api.off("settle", syncFromSnap);
    };
  }, [api, tweenScale]);

  // Re-apply tween physics when viewport size class changes
  useEffect(() => {
    if (!api) return;
    tweenScale(api);
  }, [api, isMobile, tweenScale]);

  if (displayItems.length === 0) return null;

  const activeItem = displayItems[currentIndex];
  const hasMultipleItems = displayItems.length > 1;
  // CSS `hidden md:flex` also guards against hydration flash on mobile
  const shouldShowNavArrows = showNavArrows && hasMultipleItems;

  return (
    <div className="flex w-full flex-col items-center pt-0 sm:pt-2 md:py-4 px-2 sm:px-0">
      <div
        className="flex flex-col items-center text-center px-2 sm:px-4 z-20 w-full pb-2 sm:pb-0 -mt-2 sm:mt-0 cursor-pointer"
        onClick={() => activeItem && onItemClick?.(activeItem)}
      >
        <span className="block w-full text-center" style={{ color: headerTextColour }}>
          <Typography className="[font-family:Lato] text-[var(--font-size-2xl,24px)] [font-style:normal] [font-weight:var(--font-weight-bold,700)] leading-[var(--font-leading-8,32px)] tracking-[var(--font-tracking-normal,0)] text-center sm:text-[40px] sm:leading-[normal] sm:tracking-tight">
            {displayTitle}
          </Typography>
        </span>{" "}
        {/* Product Title */}
        <Typography
          weight="medium"
          className="text-sm sm:text-lg text-[#9D1453] pt-0 transition-all duration-300 md:pt-2 md:text-xl truncate max-w-[95%] sm:max-w-[90%]"
          title={activeItem?.title}
        >
          {activeItem?.title}
        </Typography>
      </div>

      <div
        ref={autoplayRootRef}
        className="relative w-full max-w-[100%] sm:max-w-[640px] md:max-w-full lg:max-w-[820px] xl:max-w-[920px] mt-2 sm:mt-3 md:mt-6 lg:mt-8"
      >
        <Carousel
          setApi={setApi}
          plugins={[plugin.current]}
          className="w-full overflow-hidden md:overflow-visible px-0"
          opts={{
            align: "center",
            loop: true,
            dragFree: false,
            containScroll: false,
            duration: scrollDuration,
            skipSnaps: false,
          }}
        >
          <CarouselContent className="items-center pb-4 pt-2 sm:pt-2 sm:pb-6 md:pb-8 ml-0">
            {loopedItems.map((item, index) => (
              <CarouselItem
                key={`${item.id}-${index}`}
                // Wider slides on mobile so prev/next only peek and don't stack on top of center
                className="basis-[78%] sm:basis-[52%] md:basis-[58%] pl-2 sm:pl-3 md:px-6"
              >
                <div className="flex flex-col items-center justify-center">
                  <div
                    className="slide-inner w-full relative flex flex-col items-center justify-center gap-3 transition-[transform,opacity] duration-300 ease-out will-change-transform cursor-pointer"
                    onClick={() => onItemClick?.(item)}
                  >
                    {item.isVoucher ? (
                      <DealVoucherCard title={item.title} image={item.image} />
                    ) : (
                      <div className="relative mt-1 -mb-1 flex items-center justify-center sm:mt-0 sm:mb-0">
                        <Image
                          src={item.image}
                          alt={item.title}
                          width={280}
                          height={200}
                          className="object-contain drop-shadow-lg sm:drop-shadow-2xl w-44 h-32 sm:w-43 sm:h-30 md:w-70 md:h-50 mix-blend-multiply"
                          priority={index < 3}
                        />
                      </div>
                    )}
                    {showItemPoints && index === selectedSnap && (
                      <div className="flex items-center justify-center gap-2">
                        <ActiveCurrencyIcon size={30} className="shrink-0" />
                        <span className="text-[#282828] font-bold text-sm leading-5 tracking-[0.16px] tabular-nums sm:text-2xl sm:leading-8">
                          {formatPoints(item.points)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>

        {shouldShowNavArrows && (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={cn(
                "hidden md:flex absolute left-0 sm:left-1 md:left-2 top-1/2 -translate-y-1/2 z-40 h-8 w-8 sm:h-9 sm:w-9 rounded-full border border-gray-200 bg-white shadow-md",
                "hover:bg-gray-50 hover:border-gray-300 transition-colors",
                !canScrollPrev && "opacity-50 cursor-not-allowed"
              )}
              onClick={(event) => {
                event.stopPropagation();
                handlePrev();
              }}
              disabled={!canScrollPrev}
              aria-label={t("common", "ui.previousSlide") || "Previous slide"}
            >
              <ChevronLeft className="h-5 w-5 text-black" strokeWidth={1.5} />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className={cn(
                "hidden md:flex absolute right-0 sm:right-1 md:right-2 top-1/2 -translate-y-1/2 z-40 h-8 w-8 sm:h-9 sm:w-9 rounded-full border border-gray-200 bg-white shadow-md",
                "hover:bg-gray-50 hover:border-gray-300 transition-colors",
                !canScrollNext && "opacity-50 cursor-not-allowed"
              )}
              onClick={(event) => {
                event.stopPropagation();
                handleNext();
              }}
              disabled={!canScrollNext}
              aria-label={t("common", "ui.nextSlide") || "Next slide"}
            >
              <ChevronRight className="h-5 w-5 text-black" strokeWidth={1.5} />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
