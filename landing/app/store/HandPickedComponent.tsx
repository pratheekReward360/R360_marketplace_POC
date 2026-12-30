"use client";

import * as React from "react";
import Image from "@/components/ImageWithFallback";
import { useRouter } from "next/navigation";
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Typography } from "@/components/typography";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { DsSkeleton } from "@am92/react-design-system";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import type { LmsProductInfo } from "@/common/cmsEntities/productEntities";
import { formatPoints } from "@/lib/utils";
import { cmsGetHandpickedCarousel } from "@/app/actions/cmsData";

type CmsProduct = {
  id: number;
  name: string;
  price: number | null;
  points: number | null;
  currency: string | null;
  symbol: string | null;
  imageUrl: string;
  uuid: string;
  slug: string;
  category: string;
  lmsProductInfo?: LmsProductInfo;
};

type HandpickedData = {
  header: string;
  productBgColour?: string | null;
  products: CmsProduct[];
};

function getHandpickedProductPath(product: CmsProduct) {
  const category = product.category?.trim() || "all";
  const slug = product.slug || "details";
  return `/store/${category}/${product.uuid}/${slug}`;
}

export default function HandPickedCarousel() {
  const router = useRouter();
  const { activeCurrency } = useActiveCurrency();
  const [carouselApi, setCarouselApi] = React.useState<CarouselApi | null>(null);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [canScrollPrev, setCanScrollPrev] = React.useState(false);
  const [canScrollNext, setCanScrollNext] = React.useState(false);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [data, setData] = React.useState<HandpickedData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const displayData = data;

  const carouselOpts = React.useMemo(
    () => ({
      align: "center" as const,
      loop: true,
    }),
    []
  );

  // Track carousel selection for mobile border highlight
  React.useEffect(() => {
    if (!carouselApi) return;
    const handleSelect = () => {
      setSelectedIndex(carouselApi.selectedScrollSnap());
      setCanScrollPrev(carouselApi.canScrollPrev());
      setCanScrollNext(carouselApi.canScrollNext());
    };
    handleSelect();
    carouselApi.on("select", handleSelect);
    carouselApi.on("reInit", handleSelect);
    return () => {
      carouselApi.off("select", handleSelect);
      carouselApi.off("reInit", handleSelect);
    };
  }, [carouselApi]);

  const handlePrev = React.useCallback(() => {
    carouselApi?.scrollPrev();
  }, [carouselApi]);

  const handleNext = React.useCallback(() => {
    carouselApi?.scrollNext();
  }, [carouselApi]);

  // Auto-scroll functionality
  const [isHovered, setIsHovered] = React.useState(false);
  const autoScrollIntervalRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    // Only enable auto-scroll for mobile view
    if (!carouselApi || isHovered || isDesktop) {
      if (autoScrollIntervalRef.current) {
        clearInterval(autoScrollIntervalRef.current);
        autoScrollIntervalRef.current = null;
      }
      return;
    }

    autoScrollIntervalRef.current = setInterval(() => {
      carouselApi.scrollNext();
    }, 3000); // Auto-scroll every 3 seconds

    return () => {
      if (autoScrollIntervalRef.current) {
        clearInterval(autoScrollIntervalRef.current);
        autoScrollIntervalRef.current = null;
      }
    };
  }, [carouselApi, isHovered, isDesktop]);

  // Fetch CMS data via Server Action (no `/api/cms` XHR in Network tab)
  React.useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        setLoading(true);
        const json = await cmsGetHandpickedCarousel();
        // "No handpicked carousel configured" is a valid CMS state.
        if (isMounted) setData((json as HandpickedData | undefined) ?? null);
      } catch {
        if (isMounted) setData(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="relative flex items-center justify-center w-full overflow-hidden py-8 sm:py-12 px-0 sm:px-6">
        <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-[1400px] gap-6 sm:gap-8">
          {/* Header Skeleton */}
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{
              width: { xs: "250px", sm: "400px" },
              height: { xs: "32px", sm: "48px" },
            }}
          />

          {/* Carousel Skeleton */}
          <div className="relative w-full">
            <div className="flex gap-4 justify-center">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex flex-col items-center">
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: { xs: "200px", lg: "200px" },
                      height: { xs: "250px", lg: "250px" },
                      borderRadius: "24px",
                    }}
                  />
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: "120px",
                      height: "36px",
                      borderRadius: "16px",
                      mt: 1,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!displayData?.products || displayData.products.length === 0) {
    return null;
  }

  if (!displayData) {
    return null;
  }

  const hasMultipleProducts = displayData.products.length > 1;

  return (
    <section
      className="relative flex items-center justify-center w-full overflow-hidden py-12 md:py-8 px-0 sm:px-6"
      style={
        displayData.productBgColour ? { backgroundColor: displayData.productBgColour } : undefined
      }
    >
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-[1400px] gap-6 sm:gap-8">
        {/* Header - Dark Text */}
        <Typography
          weight="bold"
          className="text-3xl text-center sm:text-[40px] text-[#2D2D2D] tracking-tight"
        >
          {displayData.header}
        </Typography>

        {/* Carousel Container */}
        <div
          className={`relative w-full ${!isDesktop ? "h-[280px]" : ""}`}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Static Border Overlay - Only visible on mobile */}
          {!isDesktop && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
              <div className="w-[200px] h-[250px] border-[1.5px] border-[#97144D] rounded-[24px] relative">
                {/* Static Buy Now Button */}
                <button
                  className="absolute -bottom-5 left-1/2 -translate-x-1/2 h-12 inline-flex items-center justify-center bg-[#941B50] hover:bg-[#7a1540] text-white text-sm font-semibold px-10 rounded-lg shadow-md transition-colors whitespace-nowrap pointer-events-auto"
                  onClick={() => {
                    const activeProduct = displayData.products[selectedIndex];
                    if (activeProduct?.uuid) {
                      router.push(getHandpickedProductPath(activeProduct));
                    }
                  }}
                >
                  Redeem now
                </button>
              </div>
            </div>
          )}

          <Carousel
            className={`w-full ${isDesktop ? "px-0" : ""}`}
            opts={carouselOpts}
            setApi={setCarouselApi}
          >
            <CarouselContent
              className={`${isDesktop ? `!-ml-0 pb-8 ${displayData.products.length < 5 ? "justify-center gap-4" : ""}` : "!-ml-0 gap-3 pb-4 pt-2"}`}
            >
              {displayData.products.map((product, index) => {
                const lmsProductCurrency =
                  product.lmsProductInfo?.productCurrencies?.[activeCurrency];
                const numericValue = lmsProductCurrency?.productCurrencyValue || 0;

                // Dynamic basis class based on product count for desktop
                const productCount = displayData.products.length;
                const getDesktopBasis = () => {
                  if (productCount === 1) return "basis-full max-w-[200px]";
                  if (productCount === 2) return "basis-1/2 max-w-[200px]";
                  if (productCount === 3) return "basis-1/3 max-w-[200px]";
                  if (productCount === 4) return "basis-1/4 max-w-[200px]";
                  return "basis-1/5"; // 5 or more products
                };

                return (
                  <CarouselItem
                    key={product.id}
                    className={`${!isDesktop ? "basis-[200px] !pl-0" : `${getDesktopBasis()} !pl-0`} flex justify-center`}
                  >
                    <div
                      className={`relative ${isDesktop ? "w-[200px]" : "w-[200px]"} flex flex-col cursor-pointer`}
                      onClick={() => {
                        if (product.uuid) {
                          router.push(getHandpickedProductPath(product));
                        }
                      }}
                    >
                      {/* Card Container - Border with background color showing through */}
                      <div
                        className={`
                          relative w-full ${isDesktop ? "h-[250px]" : "h-[250px]"}
                          ${isDesktop ? "border-[1.5px] border-[#97144D] rounded-[24px]" : "border-0"}
                          ${isDesktop ? "" : "rounded-[20px]"}
                          ${isDesktop ? "" : "bg-white"}
                          flex flex-col
                          transition-shadow duration-300
                          ${isDesktop ? "hover:shadow-lg" : ""}
                          overflow-hidden
                          p-4
                        `}
                        style={
                          isDesktop
                            ? {
                                backgroundColor: displayData.productBgColour || undefined,
                                padding: "10px",
                              }
                            : {}
                        }
                      >
                        {/* Inner White Card - Desktop only */}
                        {isDesktop ? (
                          <div className="w-full h-full bg-white rounded-[20px] flex flex-col overflow-hidden p-4">
                            {/* Product Image */}
                            {product.imageUrl && (
                              <div className="h-[130px] w-full relative flex items-center justify-center pt-2 px-3">
                                <Image
                                  src={product.imageUrl}
                                  alt={product.name}
                                  fill
                                  className="object-contain transition-transform duration-300 hover:scale-110"
                                  sizes="200px"
                                  priority={index < 3}
                                />
                              </div>
                            )}

                            {/* Text Content */}
                            <div className="flex flex-col items-center text-center w-full px-3 pb-3 flex-1 justify-end gap-2">
                              {/* Product Name */}
                              <h3
                                className="text-[#333333] font-medium text-[15px] leading-tight min-h-[20px] max-w-full truncate"
                                title={product.name}
                              >
                                {product.name}
                              </h3>

                              {/* Price Section */}
                              <div className="flex items-center gap-1.5">
                                <ActiveCurrencyIcon className="w-5 h-5" />
                                <span className="text-[#282828] font-bold text-[16px]">
                                  {formatPoints(numericValue)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* Product Image - Mobile */}
                            {product.imageUrl && (
                              <div className="h-[130px] w-full relative flex items-center justify-center pt-2 px-3">
                                <Image
                                  src={product.imageUrl}
                                  alt={product.name}
                                  fill
                                  className="object-contain transition-transform duration-300 hover:scale-110"
                                  sizes="200px"
                                  priority={index < 3}
                                />
                              </div>
                            )}

                            {/* Text Content - Mobile */}
                            <div className="flex flex-col items-center text-center w-full px-3 pb-3 flex-1 justify-end gap-1">
                              {/* Product Name */}
                              <h3
                                className="text-[#333333] font-medium text-[15px] leading-tight min-h-[20px] max-w-full truncate"
                                title={product.name}
                              >
                                {product.name}
                              </h3>

                              {/* Price Section */}
                              <div className="flex items-center gap-1.5">
                                <ActiveCurrencyIcon className="w-5 h-5" />
                                <span className="text-[#333333] font-bold text-[16px]">
                                  {formatPoints(numericValue)}
                                </span>
                              </div>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Buy Now Button - Only on desktop */}
                      {isDesktop && (
                        <button
                          className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-20 bg-[#941B50] hover:bg-[#7a1540] text-white text-sm font-semibold px-10 py-2.5 rounded-lg shadow-md transition-colors whitespace-nowrap"
                          onClick={() => {
                            if (product.uuid) {
                              router.push(getHandpickedProductPath(product));
                            }
                          }}
                        >
                          Redeem now
                        </button>
                      )}
                    </div>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
          </Carousel>

          {/* Navigation Arrows */}
          {isDesktop && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className={cn(
                  "absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-40 h-9 w-9 rounded-full border border-gray-200 bg-white shadow-md",
                  "hover:bg-gray-50 hover:border-gray-300 transition-colors",
                  !hasMultipleProducts && "opacity-50 cursor-not-allowed"
                )}
                onClick={handlePrev}
                disabled={!hasMultipleProducts || !canScrollPrev}
                aria-label="Previous products"
              >
                <ChevronLeft className="h-5 w-5 text-black" strokeWidth={1.5} />
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className={cn(
                  "absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-40 h-9 w-9 rounded-full border border-gray-200 bg-white shadow-md",
                  "hover:bg-gray-50 hover:border-gray-300 transition-colors",
                  !hasMultipleProducts && "opacity-50 cursor-not-allowed"
                )}
                onClick={handleNext}
                disabled={!hasMultipleProducts || !canScrollNext}
                aria-label="Next products"
              >
                <ChevronRight className="h-5 w-5 text-black" strokeWidth={1.5} />
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
