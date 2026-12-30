"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { RiArrowRightSLine } from "@remixicon/react";
import { DsSkeleton } from "@am92/react-design-system";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import { ProductType } from "@/common/cmsEntities/productEntities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useContent } from "@/Provider/ContentProvider";
import { formatPoints } from "@/lib/utils";
import { getProductDetailsRoute } from "@/lib/pathUtils";
import { trackProductClicked } from "@/lib/analytics/events";
import { loopItems, useLoopingCarousel } from "@/hooks/useLoopingCarousel";

const DiscoverProducts = () => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  const { data, isFetching, isError } = useGetAllProducts({
    page: 1,
    perPage: 12,
    isNew: true,
    productType: ProductType.physical,
  });

  const products = (data?.data || []).filter((product) => product.lmsProductInfo);

  const { carouselRef, showArrows, shouldLoop, handleScroll, handleArrowNavigation } =
    useLoopingCarousel(isFetching ? 0 : products.length);
  const loopedProducts = loopItems(products, shouldLoop);

  if (!isFetching && (isError || !products.length)) {
    return null;
  }

  return (
    <section className="w-full bg-[#F8F7F2]">
      <div className="w-full mx-auto max-w-7xl px-5 md:px-8 lg:px-12 xl:px-0 pt-8 pb-20 md:py-12 xl:max-w-[min(80rem,calc(100%-40px))]">
        <div className="flex items-center justify-between mb-5 md:mb-6">
          {isFetching ? (
            <>
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: { xs: "180px", sm: "240px", md: "280px" },
                  height: { xs: "28px", sm: "32px", md: "36px" },
                }}
              />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: { xs: "96px", sm: "110px" },
                  height: { xs: "32px", sm: "36px" },
                  borderRadius: "6px",
                }}
              />
            </>
          ) : (
            <>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#2D2926] truncate pr-3">
                {t("voucher-redemption", "discoverProducts.title") ?? "Discover Products"}
              </h2>
              <Link href="/store" prefetch={false}>
                <button
                  type="button"
                  className="h-8 px-3 md:h-9 md:px-4 border border-[#E2E2E2] rounded-md bg-white text-[#97144D] text-sm md:text-base font-semibold hover:bg-gray-50 whitespace-nowrap"
                >
                  {t("voucher-redemption", "discoverProducts.exploreAll") ?? "Explore All"}
                </button>
              </Link>
            </>
          )}
        </div>

        <div className="relative w-full">
          <div
            ref={carouselRef}
            onScroll={handleScroll}
            className="flex overflow-x-auto hide-scrollbar scroll-smooth snap-x snap-mandatory gap-3 sm:gap-4 md:gap-5 lg:gap-6 pb-1"
          >
            {isFetching
              ? Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex-shrink-0 snap-start w-[42%] sm:w-[30%] md:w-[22%] lg:w-[calc((100%-96px)/5)] flex flex-col"
                  >
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{
                        width: "100%",
                        aspectRatio: "1 / 1",
                        borderRadius: "4px",
                        mb: 1.5,
                      }}
                    />
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: "50%", height: "14px", mb: 0.5 }}
                    />
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: "85%", height: "18px", mb: 1 }}
                    />
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: "40%", height: "20px" }}
                    />
                  </div>
                ))
              : loopedProducts.map(({ item: product, key }) => {
                  const points =
                    product.lmsProductInfo?.productCurrencies?.[activeCurrency]
                      ?.productCurrencyValue || 0;

                  return (
                    <Link
                      key={key}
                      href={getProductDetailsRoute(product)}
                      className="flex-shrink-0 snap-start w-[42%] sm:w-[30%] md:w-[22%] lg:w-[calc((100%-96px)/5)] flex flex-col group"
                      onClick={() => {
                        trackProductClicked({
                          currencyType: activeCurrency,
                          source: "discover_products",
                          product,
                        });
                      }}
                    >
                      <div className="relative w-full aspect-square bg-white overflow-hidden flex items-center justify-center">
                        <div className="relative w-[78%] h-[78%]">
                          <Image
                            src={product.image}
                            alt={product.name}
                            fill
                            sizes="(max-width: 640px) 42vw, (max-width: 1024px) 22vw, 18vw"
                            className="object-contain transition-transform duration-300 group-hover:scale-110"
                            style={{ mixBlendMode: "multiply" }}
                          />
                        </div>
                      </div>

                      <div className="mt-2.5 md:mt-3 flex flex-col gap-0.5 min-w-0">
                        {product.brand ? (
                          <p
                            className="text-[11px] md:text-xs font-normal text-[#757575] uppercase tracking-wide truncate"
                            title={product.brand}
                          >
                            {product.brand}
                          </p>
                        ) : null}
                        <h3
                          className="text-sm md:text-base font-semibold text-[#2D2926] truncate leading-snug"
                          title={product.name}
                        >
                          {product.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <ActiveCurrencyIcon size={18} currency={activeCurrency} />
                          <span className="text-sm md:text-base font-bold text-[#2D2926]">
                            {formatPoints(points)}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
          </div>

          {!isFetching && showArrows ? (
            <>
              <button
                type="button"
                onClick={() => handleArrowNavigation("left")}
                aria-label={
                  t("voucher-redemption", "discoverProducts.scrollLeft") ??
                  "Scroll discover products left"
                }
                className="hidden lg:flex absolute left-0 top-[40%] -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
              >
                <RiArrowRightSLine className="h-5 w-5 rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => handleArrowNavigation("right")}
                aria-label={
                  t("voucher-redemption", "discoverProducts.scrollRight") ??
                  "Scroll discover products right"
                }
                className="hidden lg:flex absolute right-0 top-[40%] translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
              >
                <RiArrowRightSLine className="h-5 w-5" />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default DiscoverProducts;
