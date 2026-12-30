"use client";

import React, { useEffect, useState } from "react";
import Image from "@/components/ImageWithFallback";
import { MoveRight } from "lucide-react";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import Link from "next/link";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { formatPoints } from "@/lib/utils";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { Typography } from "@/components/typography";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { properPath } from "@/lib/pathUtils";
import { RiArrowRightSLine } from "@remixicon/react";
import { loopItems, useLoopingCarousel } from "@/hooks/useLoopingCarousel";

const categorySlug = "luxury-products";

export default function LuxuryProducts() {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  const [isMobile, setIsMobile] = useState(false);

  const { data, isFetching, isError } = useGetAllProducts({
    page: 1,
    perPage: 12,
    categorySlug,
  });

  // Check if we're on client side and set mobile state based on window width
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const products = data?.data || [];

  const { carouselRef, showArrows, shouldLoop, handleScroll, handleArrowNavigation } =
    useLoopingCarousel(products.length);
  const loopedProducts = loopItems(products, shouldLoop);

  if (isFetching) {
    return (
      <div className="relative w-full h-auto md:h-[480px] lg:h-[480px] bg-white overflow-hidden py-4">
        <div className="relative z-10 p-4 md:p-8 h-full">
          <div className="flex justify-between items-center mb-6 md:mb-8">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: { xs: "200px", md: "300px" },
                height: { xs: "32px", md: "48px" },
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: { xs: "100px", md: "150px" },
                height: { xs: "40px", md: "48px" },
                borderRadius: "8px",
              }}
            />
          </div>
          <div className="flex gap-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex-shrink-0 min-w-[250px] sm:min-w-0 w-full sm:w-64 md:w-72 lg:w-80"
              >
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "100%",
                    height: { xs: "200px", md: "240px" },
                    borderRadius: "8px",
                    mb: 2,
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "80%",
                    height: "20px",
                    mb: 1,
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "60%",
                    height: "24px",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        {/* Mobile Explore Button - Bottom Left */}
        <Link
          href="/store/luxury-products"
          className="md:hidden mt-4 ml-4 bg-white text-[#8B1A1A] px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-opacity-90 transition-colors w-fit"
        >
          <span className="text-sm font-medium">{t("store", "luxuryProducts.explore")}</span>
          <MoveRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (isError || products.length === 0) {
    return null;
  }

  return (
    <div className="relative w-full h-auto md:h-[480px] lg:h-[480px] bg-white overflow-hidden py-4">
      {/* Background Image - Conditional rendering based on screen size with increased height */}
      <Image
        src={
          isMobile
            ? properPath("/assets/Luxury_Products_mobile_bg.png")
            : properPath("/assets/LuxuryProduct_BG.png")
        }
        alt={t("store", "luxuryProducts.imageAlt")}
        fill
        className="flex flex-grow object-fit object-center brightness-50"
        style={{ height: "100%", width: "100%" }}
        priority
      />{" "}
      {/* Content */}
      <div className="relative z-10 p-4 md:p-8  h-full">
        <div className="flex justify-between items-center mb-6 md:mb-8">
          <Typography size="2xl" weight="bold" className="text-white md:text-4xl">
            {t("store", "luxuryProducts.title")}
          </Typography>
          <Link
            href="/store/luxury-products"
            className="hidden md:flex bg-white text-[#8B1A1A] px-4 py-2 md:px-6 md:py-3 rounded-lg items-center gap-2 hover:bg-opacity-90 transition-colors"
          >
            <span className="text-sm md:text-base font-medium">
              {t("store", "luxuryProducts.explore")}
            </span>
            <MoveRight className="w-4 h-4 md:w-5 md:h-5" />
          </Link>
        </div>
        <div className="relative">
          <div
            ref={carouselRef}
            onScroll={handleScroll}
            className="flex overflow-x-auto gap-6 hide-scrollbar snap-x scroll-smooth lg:[&>*]:!w-[calc((100%-72px)/4)] lg:[&>*]:flex-none"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              scrollSnapType: isMobile ? "x mandatory" : "none",
            }}
          >
            {loopedProducts.map(({ item, key }, index) => {
              const lmsProductCurrency = item.lmsProductInfo?.productCurrencies?.[activeCurrency];
              const points = lmsProductCurrency?.productCurrencyValue || 0;

              return (
                <Link
                  href={`/store/${categorySlug}/${item.uuid}/${item.slug}`}
                  key={key}
                  className={`bg-white shadow-md overflow-hidden min-w-[250px] sm:min-w-0 w-full sm:w-64 md:w-72 lg:w-80 p-4 md:p-4 ${index % products.length === 0 ? "space-y-2" : "space-y-4"} flex flex-col snap-start relative`}
                >
                  {/* Frame with background */}
                  <div className="bg-[#F1F1F1] flex justify-center items-center h-48 md:h-52 lg:h-56 p-6">
                    <Image
                      src={item.image}
                      alt={item.name}
                      width={180}
                      height={100}
                      className="object-contain mix-blend-multiply transition-transform duration-300 hover:scale-110"
                    />
                  </div>
                  {/* Info */}
                  <div className="flex flex-col">
                    <p
                      className="text-xs md:text-xl font-normal truncate"
                      title={item.name?.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                    >
                      {item.name?.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                    </p>
                    <div className="flex items-center gap-1 text-gray-800 text-xs md:text-base pt-[2px] md:pt-[6px] font-medium">
                      <ActiveCurrencyIcon
                        className="w-4 h-4 md:w-5 md:h-5"
                        currency={activeCurrency}
                      />
                      {formatPoints(points)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          {showArrows ? (
            <>
              <button
                type="button"
                onClick={() => handleArrowNavigation("left")}
                aria-label="Scroll luxury products left"
                className="hidden lg:flex absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
              >
                <RiArrowRightSLine className="h-5 w-5 rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => handleArrowNavigation("right")}
                aria-label="Scroll luxury products right"
                className="hidden lg:flex absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
              >
                <RiArrowRightSLine className="h-5 w-5" />
              </button>
            </>
          ) : null}
        </div>
        {/* Mobile Explore Button - Bottom Left */}
        <Link
          href="/store/luxury-products"
          className="md:hidden mt-4 bg-white text-[#8B1A1A] px-3 py-1.5 rounded-lg flex items-center gap-1.5 hover:bg-opacity-90 transition-colors w-fit"
        >
          <span className="text-xs font-medium">{t("store", "luxuryProducts.explore")}</span>
          <MoveRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
