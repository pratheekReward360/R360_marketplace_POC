"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import PointsCategoryTriard from "@/app/_landingPage/PointsCategoryTriard";
import { LandingPageInitialDataProvider } from "@/Provider/LandingPageInitialDataProvider";
import type { ProcessedLandingPageData } from "@/common/cmsEntities/landingPageEntities";
import { getCarouselBanner } from "@/lib/landingPageBanner";
import { getFeaturedVouchersCarousel, getTrendingProductsCarousel } from "@/lib/trendingProducts";

const JoinOurProgram = dynamic(() => import("@/app/_landingPage/JoinOurProgram"));
const TrendingProducts = dynamic(() => import("@/app/_landingPage/TrendingProducts"));
const FeaturedVouchers = dynamic(() => import("@/app/_landingPage/FeaturedVouchers"));
const ExclusiveDeals = dynamic(() => import("@/app/_landingPage/ExclusiveDeals"));

interface HomePageClientProps {
  initialLandingPageData?: ProcessedLandingPageData;
  skipPointsBannerImages?: boolean;
  pointsBannerImageLayer?: ReactNode;
}

export default function HomePageClient({
  initialLandingPageData,
  skipPointsBannerImages = false,
  pointsBannerImageLayer,
}: HomePageClientProps) {
  const joinOurProgramBanner = getCarouselBanner(initialLandingPageData);
  const trendingProductsCarousel = getTrendingProductsCarousel(
    initialLandingPageData?.curatedCarousels
  );
  const featuredVouchersCarousel = getFeaturedVouchersCarousel(
    initialLandingPageData?.curatedCarousels
  );

  const isPointsCategoryTriardActive = Boolean(
    initialLandingPageData?.categoryTile && initialLandingPageData.categoryTile.isActive !== false
  );
  const isJoinOurProgramActive = Boolean(
    joinOurProgramBanner && joinOurProgramBanner.isActive !== false
  );
  const isTrendingProductsActive = Boolean(trendingProductsCarousel);
  const isFeaturedVouchersActive = Boolean(
    featuredVouchersCarousel && featuredVouchersCarousel.isActive !== false
  );

  const shouldRenderPointsCategoryTriard = !initialLandingPageData || isPointsCategoryTriardActive;
  const shouldRenderJoinOurProgram = !initialLandingPageData || isJoinOurProgramActive;
  const shouldRenderTrendingProducts = !initialLandingPageData || isTrendingProductsActive;
  const shouldRenderFeaturedVouchers = !initialLandingPageData || isFeaturedVouchersActive;

  return (
    <LandingPageInitialDataProvider initialData={initialLandingPageData}>
      <div>
        {shouldRenderPointsCategoryTriard ? (
          <PointsCategoryTriard
            skipBannerImages={skipPointsBannerImages}
            bannerImageLayer={pointsBannerImageLayer}
          />
        ) : null}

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
    </LandingPageInitialDataProvider>
  );
}
