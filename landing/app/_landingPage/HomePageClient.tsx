"use client";

import { useEffect, useState } from "react";
import JoinOurProgram from "./JoinOurProgram";
import TrendingProducts from "./TrendingProducts";
import FeaturedVouchers from "./FeaturedVouchers";
import ExclusiveDeals from "./ExclusiveDeals";
import PointsCategoryTriard from "./PointsCategoryTriard";
import { useGetExclusiveDeals, useGetLandingPageData } from "@/apis/cms/cmsApis";
import { BANNER_TYPES } from "@/lib/bannerConstants";
import { getFeaturedVouchersCarousel, getTrendingProductsCarousel } from "@/lib/trendingProducts";
import ApiErrorView from "@/components/ApiErrorView";

export default function HomePageClient() {
  const [isHydrated, setIsHydrated] = useState(false);
  const {
    data: landingPageData,
    isLoading: isLandingPageLoading,
    isError: isLandingPageError,
    refetch: refetchLandingPage,
  } = useGetLandingPageData();
  const { refetch: refetchExclusiveDeals } = useGetExclusiveDeals();

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  if (!isHydrated) {
    return <div className="page-main-container" />;
  }

  if (isLandingPageError) {
    return (
      <ApiErrorView
        onRetry={() => {
          void refetchLandingPage();
          void refetchExclusiveDeals();
        }}
      />
    );
  }

  const joinOurProgramBanner = landingPageData?.bannerComponents?.find((banner) =>
    banner.sideText?.toLowerCase().includes(BANNER_TYPES.CAROUSEL_BANNER)
  );

  const trendingProductsCarousel = getTrendingProductsCarousel(landingPageData?.curatedCarousels);
  const featuredVouchersCarousel = getFeaturedVouchersCarousel(landingPageData?.curatedCarousels);

  const isPointsCategoryTriardActive = Boolean(
    landingPageData?.categoryTile && landingPageData.categoryTile.isActive !== false
  );
  const isJoinOurProgramActive = Boolean(
    joinOurProgramBanner && joinOurProgramBanner.isActive !== false
  );
  const isTrendingProductsActive = Boolean(trendingProductsCarousel);
  const isFeaturedVouchersActive = Boolean(
    featuredVouchersCarousel && featuredVouchersCarousel.isActive !== false
  );
  const shouldRenderPointsCategoryTriard = isLandingPageLoading || isPointsCategoryTriardActive;
  const shouldRenderJoinOurProgram = isLandingPageLoading || isJoinOurProgramActive;
  const shouldRenderTrendingProducts = isLandingPageLoading || isTrendingProductsActive;
  const shouldRenderFeaturedVouchers = isLandingPageLoading || isFeaturedVouchersActive;

  return (
    <div>
      {shouldRenderPointsCategoryTriard ? <PointsCategoryTriard /> : null}

      <div className="page-main-container">
        {shouldRenderJoinOurProgram ? (
          <div className="min-h-[200px] sm:min-h-[300px] md:min-h-[400px] pt-5 md:pt-5 px-5">
            <JoinOurProgram />
          </div>
        ) : null}
        {shouldRenderTrendingProducts ? <TrendingProducts /> : null}
        {shouldRenderFeaturedVouchers ? <FeaturedVouchers /> : null}
        <ExclusiveDeals />
      </div>
    </div>
  );
}
