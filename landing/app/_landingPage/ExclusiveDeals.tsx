"use client";
import { Typography } from "@/components/typography";
import { Button } from "@/components/ui/button";
import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useContent } from "@/Provider/ContentProvider";
import { useGetExclusiveDeals, useGetLandingPageData } from "@/apis/cms/cmsApis";
import { getExclusiveDealsCarousel } from "@/lib/exclusiveDeals";
import { hasDealRedirectUrl } from "@/lib/deals";
import { DsSkeleton } from "@am92/react-design-system";
import { RiArrowRightSLine } from "@remixicon/react";
import { loopItems, useLoopingCarousel } from "@/hooks/useLoopingCarousel";

const ExclusiveDeals = () => {
  const { t } = useContent();
  const router = useRouter();
  const {
    data: exclusiveDealsData,
    isLoading,
    isError: isExclusiveDealsError,
  } = useGetExclusiveDeals();
  const { data: landingPageData, isError: isLandingPageError } = useGetLandingPageData();

  const exclusiveDealsCarousel = useMemo(
    () => getExclusiveDealsCarousel(landingPageData?.curatedCarousels),
    [landingPageData]
  );

  const cmsTitle = exclusiveDealsCarousel?.header?.trim();
  const cmsSubTitle = exclusiveDealsCarousel?.subHeader?.trim();

  // Use API data if available, otherwise fallback to empty arrays
  const Redeem = useMemo(() => {
    return exclusiveDealsData?.redeem || [];
  }, [exclusiveDealsData]);

  const Earn = useMemo(() => {
    return exclusiveDealsData?.earn || [];
  }, [exclusiveDealsData]);

  const [activeTab, setActiveTab] = useState("redeem");

  // Auto-switch to a tab that has products if the current tab has none
  React.useEffect(() => {
    if (activeTab === "redeem" && Redeem.length === 0 && Earn.length > 0) {
      setActiveTab("earn");
    } else if (activeTab === "earn" && Earn.length === 0 && Redeem.length > 0) {
      setActiveTab("redeem");
    }
  }, [activeTab, Redeem.length, Earn.length]);

  // Determine which products to show based on the active tab
  const productsToShow = activeTab === "redeem" ? Redeem : Earn;
  const shouldShowDesktopArrows = productsToShow.length > 5;

  const { carouselRef, showArrows, shouldLoop, handleScroll, handleArrowNavigation } =
    useLoopingCarousel(productsToShow.length);
  const loopedProducts = loopItems(productsToShow, shouldLoop);
  const displayDesktopArrows = shouldShowDesktopArrows && showArrows;

  // Description text: prefer CMS subHeader; fallback to translation per active tab
  const descriptionText =
    cmsSubTitle && cmsSubTitle.length > 0
      ? cmsSubTitle
      : activeTab === "redeem"
        ? t("landing-page", "exclusiveDeals.descriptions.redeem")
        : t("landing-page", "exclusiveDeals.descriptions.earn");

  if (isLoading) {
    return (
      <div className="w-full max-w-[1200px] mx-auto px-4 pt-5 md:pt-16 pb-10 md:px-0">
        {/* Header Skeleton */}
        <div className="flex justify-between items-center">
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
        </div>

        {/* Tabs Skeleton */}
        <div className="flex flex-row gap-2 sm:gap-4 pt-[22px]">
          <DsSkeleton
            variant="rectangular"
            animation="wave"
            sx={{
              width: { xs: "72px", sm: "84px", md: "100px" },
              height: { xs: "32px", sm: "36px", md: "40px" },
              borderRadius: "24px",
            }}
          />
          <DsSkeleton
            variant="rectangular"
            animation="wave"
            sx={{
              width: { xs: "72px", sm: "84px", md: "100px" },
              height: { xs: "32px", sm: "36px", md: "40px" },
              borderRadius: "24px",
            }}
          />
        </div>

        {/* Description Skeleton */}
        <div className="pt-2 md:pt-4">
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{
              width: { xs: "60%", md: "50%" },
              height: { xs: "20px", md: "24px" },
            }}
          />
        </div>

        {/* Products Skeleton */}
        <div className="pt-3 md:pt-5">
          <div className="overflow-x-auto sm:overflow-x-visible hide-scrollbar">
            <div className="flex gap-3 sm:grid sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 lg:gap-6 pr-4 sm:pr-0">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex-shrink-0 w-[calc(50vw-32px)] sm:w-auto flex flex-col min-w-0"
                >
                  <div className="border border-[#F1F1F1] rounded-[8px] overflow-hidden">
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{
                        width: "100%",
                        height: { xs: "150px", sm: "180px", md: "200px" },
                      }}
                    />
                    <div className="bg-[#F4EBF9] px-3 py-2">
                      <DsSkeleton
                        variant="text"
                        animation="wave"
                        sx={{
                          width: "80%",
                          height: "20px",
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isExclusiveDealsError || isLandingPageError || productsToShow.length === 0) {
    return null;
  }

  return (
    <div className="w-full max-w-[1200px] mx-auto pt-5 md:pt-16 pb-10 px-5 sm:px-5 md:px-0">
      <div className="flex justify-between items-center">
        <Typography color="axis-heading" weight="bold" className="text-xl md:text-3xl" size="3xl">
          {cmsTitle && cmsTitle.length > 0 ? cmsTitle : t("landing-page", "exclusiveDeals.title")}
        </Typography>
        <Button
          id="exclusive-deals-all-products"
          variant="outline"
          className="inline flex flex-col h-8 px-4 border-[#E2E2E2] rounded-sm md:rounded-lg md:h-9 md:px-4 text-[#97144D] bg-[#F9F9F9] text-sm md:text-base"
          onClick={() => router.push("/deals")}
        >
          {t("landing-page", "exclusiveDeals.exploreButton")}
        </Button>
      </div>

      {/* Redeem & Earn button container */}
      {Redeem.length > 0 && Earn.length > 0 && (
        <div className="flex flex-row gap-2 sm:gap-4 pt-3 md:pt-[22px]">
          {Redeem.length > 0 && (
            <button
              id="exclusive-deals-redeem-button"
              className={`py-1.5 px-3 text-xs sm:py-2 sm:px-3 sm:text-sm md:py-2 md:px-3 md:text-base w-auto min-w-[72px] sm:min-w-[84px] rounded-3xl transition-colors border ${activeTab === "redeem" ? "bg-[#ED1164] text-white border-[#E2E2E2]" : "bg-white text-black border-gray-300"}`}
              onClick={() => setActiveTab("redeem")}
            >
              {t("landing-page", "exclusiveDeals.tabs.redeem")}
            </button>
          )}
          {Earn.length > 0 && (
            <button
              id="exclusive-deals-earn-button"
              className={`py-1.5 px-3 text-xs sm:py-2 sm:px-3 sm:text-sm md:py-2 md:px-3 md:text-base w-auto min-w-[72px] sm:min-w-[84px] rounded-3xl transition-colors border ${activeTab === "earn" ? "bg-[#ED1164] text-white border-[#E2E2E2]" : "bg-white text-black border-gray-300"}`}
              onClick={() => setActiveTab("earn")}
            >
              {t("landing-page", "exclusiveDeals.tabs.earn")}
            </button>
          )}
        </div>
      )}

      <div className="pt-2 md:pt-4">
        <h3 className="font-semibold md:text-xl">{descriptionText}</h3>
      </div>

      <div className="pt-3 md:pt-5">
        {productsToShow.length === 0 ? (
          <div className="flex justify-center items-center py-10">
            <p className="text-gray-500">{t("deals", "noDealsShort")}</p>
          </div>
        ) : (
          <div className="relative">
            <div
              ref={carouselRef}
              onScroll={handleScroll}
              className={`overflow-x-auto hide-scrollbar scroll-smooth ${shouldShowDesktopArrows ? "lg:overflow-x-auto" : "lg:overflow-x-visible"}`}
            >
              <div
                className={`flex gap-3 sm:grid sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 pr-4 sm:pr-0 ${shouldShowDesktopArrows ? "lg:flex lg:gap-6 lg:[&>*]:!w-[calc((100%-96px)/5)] lg:[&>*]:flex-none" : "lg:grid-cols-5 lg:gap-6"}`}
              >
                {loopedProducts.map(({ item: product, key }) => {
                  const isNavigable = hasDealRedirectUrl(product);

                  return (
                    <div
                      key={key}
                      className={`flex-shrink-0 w-[calc(50vw-32px)] sm:w-auto flex flex-col group min-w-0 ${
                        isNavigable ? "cursor-pointer" : "cursor-default"
                      }`}
                      onClick={() => {
                        if (isNavigable && product.id) {
                          router.push(`/deals/${encodeURIComponent(product.id)}`);
                        }
                      }}
                    >
                      {/* Complete Card with integrated name section */}
                      <div className="border border-[#F1F1F1] rounded-[8px] overflow-hidden">
                        {/* Product Image Container */}
                        <div className="bg-cover bg-center w-full aspect-[208/180] pb-3 relative">
                          <div className="flex items-center justify-center h-full">
                            <div className="w-3/4 h-3/4 relative">
                              <img
                                src={product.image}
                                alt={product.name}
                                className={`w-full h-full object-contain mix-blend-multiply ${
                                  isNavigable
                                    ? "transition-transform duration-300 ease-in-out group-hover:scale-105"
                                    : ""
                                }`}
                                style={{ mixBlendMode: "multiply" }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Product Name with background */}
                        <div className="bg-[#F4EBF9] px-3 py-2">
                          <h3
                            className="text-base font-medium text-start truncate"
                            title={product.name}
                          >
                            {product.name}
                          </h3>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {displayDesktopArrows ? (
              <>
                <button
                  type="button"
                  onClick={() => handleArrowNavigation("left")}
                  aria-label="Scroll exclusive deals left"
                  className="hidden lg:flex absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
                >
                  <RiArrowRightSLine className="h-5 w-5 rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => handleArrowNavigation("right")}
                  aria-label="Scroll exclusive deals right"
                  className="hidden lg:flex absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
                >
                  <RiArrowRightSLine className="h-5 w-5" />
                </button>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

export default ExclusiveDeals;
