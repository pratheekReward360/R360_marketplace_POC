"use client";

import { useEffect, useState } from "react";
import CategoryGrid from "./CategoryGrid";
import ProductCarousel from "./product_carosel";
import { useGetDealStoreCarousels, useGetRewardsHomeData } from "@/apis/cms/cmsApis";
import LuxuryProducts from "./LuxuryProducts";
import { VouchersSection } from "./voucherSection";
import DealsOfTheDay from "./DealsOfTheDay";
import HandPickedComponent from "./HandPickedComponent";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useContent } from "@/Provider/ContentProvider";
import { trackStoreViewed } from "@/lib/analytics/events";
import { unwrapEntity } from "@/lib/cms/strapiAdapter";
import ApiErrorView from "@/components/ApiErrorView";

export default function StorePageClient() {
  const [isHydrated, setIsHydrated] = useState(false);
  const { t } = useContent();
  const {
    data: homeData,
    isFetching,
    isError: isHomeError,
    refetch: refetchHome,
  } = useGetRewardsHomeData();
  const {
    data: dealStoreData,
    isFetching: isDealsFetching,
    isError: isDealsError,
    refetch: refetchDeals,
  } = useGetDealStoreCarousels("AXISEDGE");

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    trackStoreViewed({ source: "store_home" });
  }, []);

  if (!isHydrated) {
    return <div className="page-main-container" />;
  }

  const breadcrumbItems = [
    { label: t("store", "breadcrumb.home"), href: "/" },
    { label: t("store", "breadcrumb.store") },
  ];

  if (!isFetching && !isDealsFetching && (isHomeError || isDealsError) && !homeData) {
    return (
      <div>
        <Breadcrumb items={breadcrumbItems} />
        <ApiErrorView
          onRetry={() => {
            void refetchHome();
            void refetchDeals();
          }}
        />
      </div>
    );
  }

  const isCategoryGridActive = Boolean(
    homeData?.categoryTile && homeData.categoryTile.isActive !== false
  );
  const isDealsOfTheDayActive = (() => {
    const firstItem = dealStoreData?.data?.[0];
    const attrs = unwrapEntity<any>(firstItem);
    return Boolean(attrs && attrs.isActive !== false);
  })();
  const isHandPickedActive = Boolean(
    homeData?.carouselComponent && homeData.carouselComponent.isActive !== false
  );
  const isVoucherSectionActive = Boolean(
    homeData?.brandSection && homeData.brandSection.isActive !== false
  );

  const shouldRenderCategoryGrid = isFetching || isCategoryGridActive;
  const shouldRenderDealsOfTheDay = isDealsFetching || isDealsOfTheDayActive;
  const shouldRenderHandPicked = isFetching || isHandPickedActive;
  const shouldRenderVoucherSection = isFetching || isVoucherSectionActive;

  const shouldRenderTopGrid = shouldRenderCategoryGrid || shouldRenderDealsOfTheDay;
  const topGridClassName =
    shouldRenderCategoryGrid && shouldRenderDealsOfTheDay
      ? "grid grid-cols-1 xl:grid-cols-2 gap-8 xl:gap-10 2xl:gap-[86px] w-full items-start"
      : "grid grid-cols-1 gap-8 w-full items-start";

  return (
    <div>
      <Breadcrumb items={breadcrumbItems} />

      <main className="page-main-container flex flex-col items-center">
        <div className="w-full max-w-full xl:max-w-[1200px]">
          {shouldRenderTopGrid ? (
            <div className={topGridClassName}>
              {shouldRenderCategoryGrid ? (
                <div className="w-full h-full flex items-start">
                  <CategoryGrid
                    categoryTile={homeData?.categoryTile}
                    isLoading={isFetching || !homeData}
                  />
                </div>
              ) : null}
              {shouldRenderDealsOfTheDay ? (
                <div className="w-full h-full flex items-start justify-center xl:justify-start">
                  <DealsOfTheDay />
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="w-full  flex flex-row mt-6 justify-center">
            <LuxuryProducts />
          </div>

          {shouldRenderHandPicked ? (
            <div className="w-full flex flex-row pt-0 md:pt-14 lg:pt-14 justify-center">
              <HandPickedComponent />
            </div>
          ) : null}

          <div className="w-full mt-6 md:mt-6 lg:mt-8 flex justify-center">
            <ProductCarousel />
          </div>
          {shouldRenderVoucherSection ? (
            <div className="w-full mt-6 md:mt-6 lg:mt-8 pb-4 md:pb-8 flex justify-center">
              <VouchersSection />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
