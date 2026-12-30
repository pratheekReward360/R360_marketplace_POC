"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { formatPoints } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { RiArrowRightSLine } from "@remixicon/react";
import { loopItems, useLoopingCarousel } from "@/hooks/useLoopingCarousel";

const ProductGrid = () => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  const { data, isFetching, isError } = useGetAllProducts({
    page: 1,
    perPage: 12,
    isNew: true,
  });

  const products = (data?.data || []).filter((product) => product.lmsProductInfo);

  const { carouselRef, showArrows, shouldLoop, handleScroll, handleArrowNavigation } =
    useLoopingCarousel(products.length);
  const loopedProducts = loopItems(products, shouldLoop);

  if (isFetching) {
    return (
      <section className="flex flex-row justify-center items-center bg-white w-full px-5 py-4 sm:py-6">
        <div className="flex flex-col w-full mx-auto">
          <div className="flex items-center justify-between mb-3 sm:mb-4 md:mb-6">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: { xs: "200px", sm: "250px", md: "300px" },
                height: { xs: "28px", sm: "32px", md: "36px" },
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: { xs: "80px", sm: "100px" },
                height: { xs: "32px", sm: "36px" },
                borderRadius: "6px",
              }}
            />
          </div>
          <div className="flex overflow-x-auto hide-scrollbar pb-4 snap-x snap-mandatory sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4 md:gap-12 sm:overflow-x-visible sm:pb-0">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex-shrink-0 w-[70%] snap-center sm:w-full flex flex-col items-center"
              >
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "264px",
                    height: "350px",
                    borderRadius: "8px",
                    mb: 2,
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "200px",
                    height: "20px",
                    mb: 1,
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "120px",
                    height: "24px",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!isFetching && (isError || !products.length)) {
    return null;
  }

  // No carousel options needed

  return (
    <section className="flex flex-row justify-center items-center bg-white w-full py-4 px-5 md:py-6 md:px-0">
      <div className="flex flex-col w-full mx-auto">
        <div className="flex items-center justify-between mb-3 sm:mb-4 md:mb-6">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold truncate pr-2">
            {t("store", "productCarousel.title")}
          </h2>
          <Link href="/store/new">
            <button className="h-8 px-3 border border-[#E2E2E2] rounded-sm md:rounded-lg md:h-9 md:px-4 text-[#97144D] bg-[#F9F9F9] text-sm md:text-base hover:bg-gray-100 whitespace-nowrap">
              {t("store", "productCarousel.viewAll")}
            </button>
          </Link>
        </div>

        <div className="w-full relative">
          {/* Horizontal scrolling for mobile, grid layout for larger screens */}
          <div
            ref={carouselRef}
            onScroll={handleScroll}
            className="flex overflow-x-auto hide-scrollbar pb-0 snap-x snap-mandatory gap-4 md:gap-12 md:pb-4 scroll-smooth lg:[&>*]:!w-[calc((100%-144px)/4)] lg:[&>*]:flex-none"
          >
            {loopedProducts.map(({ item: product, key }) => {
              const lmsProductInfo = product.lmsProductInfo!;
              const imgUrl = product.image;
              const name = product.name;
              const discount = lmsProductInfo.discount || 0;
              const lmsProductCurrency =
                product.lmsProductInfo?.productCurrencies?.[activeCurrency];
              const points = lmsProductCurrency?.productCurrencyValue || 0;

              return (
                <Link
                  href={`/store/${product.category}/${product.uuid}/${product.slug}`}
                  key={key}
                  className="flex-shrink-0 w-[70%] snap-center sm:w-[40%] md:w-[32%] flex flex-col items-center"
                >
                  {/* Card with background */}
                  <div className="w-full aspect-[4/3] sm:aspect-[3/4] overflow-hidden flex items-center justify-center shadow-sm bg-gray-50 rounded-lg">
                    {/* Product Image */}
                    <div className="relative w-full h-full p-5 md:p-4">
                      <Image
                        src={imgUrl}
                        alt={name}
                        fill
                        sizes="(max-width: 640px) 70vw, (max-width: 768px) 33vw, 25vw"
                        className="object-contain transition-transform duration-300 hover:scale-110"
                        style={{ mixBlendMode: "multiply" }}
                        priority
                        id={`product-image-${product.uuid}`}
                      />
                    </div>
                  </div>

                  {/* Product Details */}
                  <div className="w-full mt-2">
                    <h3
                      style={{
                        overflow: "hidden",
                        color: "var(--color-black, #000)",
                        textOverflow: "ellipsis",
                        fontFamily: "Lato",
                        fontSize: "var(--font-size-base, 16px)",
                        fontStyle: "normal",
                        fontWeight: 500,
                        lineHeight: "var(--font-leading-6, 24px)",
                        letterSpacing: "var(--font-tracking-normal, 0)",
                        whiteSpace: "nowrap",
                        maxWidth: "100%",
                        padding: "0 4px",
                        marginBottom: "4px",
                        textAlign: "left",
                      }}
                      title={name}
                    >
                      {name.length > 24 ? `${name.substring(0, 24)}...` : name}
                    </h3>
                    <div className="flex items-center justify-start pl-1 gap-1 sm:gap-2">
                      <span className="flex gap-1 items-center text-base sm:text-lg font-bold">
                        <ActiveCurrencyIcon size={24} currency={activeCurrency} />
                        {formatPoints(points)}
                      </span>
                      {discount ? (
                        <span className="text-green-600 text-xs sm:text-sm font-semibold">
                          {discount}% OFF
                        </span>
                      ) : null}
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
                aria-label="Scroll discover products left"
                className="hidden lg:flex absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
              >
                <RiArrowRightSLine className="h-5 w-5 rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => handleArrowNavigation("right")}
                aria-label="Scroll discover products right"
                className="hidden lg:flex absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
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

export default ProductGrid;
