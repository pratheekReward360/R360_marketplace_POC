"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RiLockLine } from "@remixicon/react";
import Image from "@/components/ImageWithFallback";
import { useRouter } from "next/navigation";
import CircularCarousel, { CarouselItemContent } from "../../components/CircularCarousel";
import CountdownTimer from "../../components/CountdownTimer";
import { useGetDealStoreCarousels } from "@/apis/cms/cmsApis";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { LmsProductInfo, ProductType } from "@/common/cmsEntities/productEntities";
import { mediaUrl, unwrapEntity, unwrapRelation } from "@/lib/cms/strapiAdapter";

const DealsOfTheWeek = () => {
  const { t } = useContent();
  const router = useRouter();
  const { activeCurrency } = useActiveCurrency();
  const { data: dealStoreData, isLoading } = useGetDealStoreCarousels("AXISEDGE");
  const [activeProduct, setActiveProduct] = useState<any>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [isWithinRange, setIsWithinRange] = useState(false);
  const hoverCountRef = useRef(0);

  const hoverOn = () => {
    hoverCountRef.current += 1;
    setIsHovering(true);
  };

  const hoverOff = () => {
    hoverCountRef.current = Math.max(0, hoverCountRef.current - 1);
    if (hoverCountRef.current === 0) {
      setIsHovering(false);
    }
  };

  // Store full product data for navigation
  const productsData = useMemo(() => {
    const firstItem = dealStoreData?.data?.[0];
    const attrs = unwrapEntity<any>(firstItem);
    return unwrapRelation(attrs?.current_deals);
  }, [dealStoreData]);

  const carouselItems = useMemo(() => {
    if (!productsData || productsData.length === 0) {
      return [];
    }

    const getProductPoints = (product: any): number | undefined => {
      const attrs = unwrapEntity<any>(product);
      const lmsProductInfo: LmsProductInfo = attrs?.lmsProductInfo;
      const value = lmsProductInfo?.productCurrencies?.[activeCurrency]?.productCurrencyValue;
      return typeof value === "number" && !Number.isNaN(value) ? value : undefined;
    };

    const mapped = productsData.map((product: any, index: number): CarouselItemContent => {
      const attrs = unwrapEntity<any>(product);
      const imageUrl = mediaUrl(attrs?.primaryImage);
      const title = attrs?.displayName || attrs?.name || "";
      const isVoucher = attrs?.productType === ProductType.digital_voucher;
      // Always use index as ID for consistent mapping
      return {
        id: index,
        title: title,
        image: imageUrl,
        points: getProductPoints(product),
        isVoucher,
      };
    });
    return mapped;
  }, [productsData, activeCurrency]);

  // Handle active product change from carousel
  const handleActiveProductChange = useCallback(
    (item: CarouselItemContent | null) => {
      if (!item || !productsData.length) return;

      const index = item.id as number;

      if (index >= 0 && index < productsData.length) {
        setCurrentIndex(index);
        setActiveProduct(productsData[index]);
      }
    },
    [productsData]
  );

  // Get background images from API response
  const desktopBgImage = useMemo(() => {
    const firstItem = dealStoreData?.data?.[0];
    const attrs = unwrapEntity<any>(firstItem);
    return mediaUrl(attrs?.bgImage);
  }, [dealStoreData]);

  const mobileBgImage = useMemo(() => {
    const firstItem = dealStoreData?.data?.[0];
    const attrs = unwrapEntity<any>(firstItem);
    return mediaUrl(attrs?.bgImage);
  }, [dealStoreData]);

  const dealsHeader = useMemo(() => {
    const firstItem = dealStoreData?.data?.[0];
    const attrs = unwrapEntity<any>(firstItem);
    return attrs?.header || "Deals of the week";
  }, [dealStoreData]);

  // Get header text color from API response
  const headerTextColour = useMemo(() => {
    const firstItem = dealStoreData?.data?.[0];
    const attrs = unwrapEntity<any>(firstItem);
    return attrs?.headerTextColour || "#A11450";
  }, [dealStoreData]);

  const dealAttributes = useMemo(() => {
    const firstItem = dealStoreData?.data?.[0];
    return unwrapEntity<any>(firstItem);
  }, [dealStoreData]);

  const hasTimerDetails = useMemo(
    () => Boolean(dealAttributes?.startDate && dealAttributes?.endDate),
    [dealAttributes]
  );
  const showTimer = hasTimerDetails && isWithinRange && Boolean(dealAttributes?.endDate);
  const isUnlockState = isWithinRange || !hasTimerDetails;

  useEffect(() => {
    const checkRange = () => {
      const startStr = dealAttributes?.startDate;
      const endStr = dealAttributes?.endDate;
      if (!startStr || !endStr) {
        setIsWithinRange(false);
        return;
      }
      const now = new Date().getTime();
      const start = new Date(startStr).getTime();
      const end = new Date(endStr).getTime();
      setIsWithinRange(now >= start && now <= end);
    };

    checkRange();
    const interval = setInterval(checkRange, 1000);
    return () => clearInterval(interval);
  }, [dealAttributes]);

  // Set initial active product when products data is loaded
  useEffect(() => {
    if (productsData && productsData.length > 0 && !activeProduct) {
      setActiveProduct(productsData[0]);
    }
  }, [productsData, activeProduct]);

  // Handle Buy now button click
  const handleBuyNowClick = (index?: number) => {
    const product =
      typeof index === "number"
        ? productsData[index]
        : (activeProduct ?? productsData[currentIndex]);
    if (!product) return;

    const productAttributes = unwrapEntity<any>(product);
    const uuid = productAttributes?.uuid || productAttributes?.productId;
    const slug = productAttributes?.slug || "details";
    const isVoucher = productAttributes?.productType === ProductType.digital_voucher;

    if (!uuid) return;

    if (isVoucher) {
      router.push(`/vouchers/${uuid}/${slug}`);
      return;
    }

    const categoriesArr = unwrapRelation(productAttributes?.categories);
    const firstCat = categoriesArr[0];
    const category =
      firstCat?.slug ??
      firstCat?.attributes?.slug ??
      (typeof productAttributes?.category === "string"
        ? productAttributes.category
        : productAttributes?.category?.slug) ??
      "all";

    router.push(`/store/${category}/${uuid}/${slug}`);
  };

  return (
    <div className="w-full flex justify-center relative z-0">
      {/* ---------------- DESKTOP VERSION ---------------- */}
      <div
        className="hidden md:flex w-full md:max-w-[590px] flex-col items-center relative flex-shrink-0 deals-of-day-wrapper opacity-100 overflow-hidden"
        onMouseEnter={hoverOn}
        onMouseLeave={hoverOff}
      >
        {/* Background */}
        {desktopBgImage && (
          <Image
            src={desktopBgImage}
            alt={t("common", "images.dealsBackground")}
            fill
            priority
            className="object-cover object-bottom pointer-events-none select-none -z-10"
          />
        )}

        {/* Carousel Section */}
        <div
          className="w-full pt-2 sm:pt-4 md:pt-4 lg:pt-5"
          onMouseEnter={hoverOn}
          onMouseLeave={hoverOff}
        >
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-8">
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "200px",
                  height: "32px",
                  mb: 4,
                }}
              />
              <DsSkeleton
                variant="circular"
                animation="wave"
                sx={{
                  width: "200px",
                  height: "200px",
                }}
              />
            </div>
          ) : (
            <CircularCarousel
              items={carouselItems.length > 0 ? carouselItems : []}
              headerTitle={dealsHeader}
              headerTextColour={headerTextColour}
              onActiveChange={handleActiveProductChange}
              onItemClick={(item) => handleBuyNowClick(item.id as number)}
              paused={isHovering}
              autoplayInterval={3000}
              scrollDuration={40}
              showItemPoints={!isUnlockState}
            />
          )}
        </div>

        {/* Bottom Section: Timer & Button */}
        <div className="flex flex-col items-center z-10 relative w-full px-2 pb-4 sm:pb-5 md:pb-4 lg:pb-5 mt-2 gap-3">
          {isLoading ? (
            <>
              <div className="flex items-center justify-center gap-3 mb-6">
                <DsSkeleton variant="circular" animation="wave" sx={{ width: 38, height: 38 }} />
                <DsSkeleton variant="text" animation="wave" sx={{ width: 180, height: 44 }} />
              </div>
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: { xs: "280px", lg: "320px" },
                  height: { xs: "56px", lg: "60px" },
                  borderRadius: "8px",
                }}
              />
            </>
          ) : (
            <>
              {/* Timer slot — reserved even when timer is absent so the button stays anchored */}
              <div className="w-full flex flex-col items-center justify-center min-h-[28px]">
                {showTimer && (
                  <div
                    className="w-full flex flex-col items-center cursor-pointer"
                    onClick={() => handleBuyNowClick()}
                  >
                    <CountdownTimer endDate={dealAttributes.endDate} className="mt-0" />
                  </div>
                )}
              </div>
              <button
                onClick={() => handleBuyNowClick()}
                className="w-[288px] h-[56px] rounded-[8px] px-4 flex items-center justify-center gap-2 text-white text-lg font-bold shadow-xl bg-[#9D1453] hover:bg-[#8a1048] transition-colors"
                style={{
                  borderBottom: "4px solid #5B0027", // 3D effect
                }}
              >
                {isUnlockState ? (
                  <>
                    <RiLockLine size={24} className="mr-1" />
                    {t("store", "dealsOfTheDay.unlockPrice") || "Unlock Price"}
                  </>
                ) : (
                  t("product", "productPage.buyNow")
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* ---------------- MOBILE VERSION ---------------- */}
      <div className="md:hidden w-full flex justify-center px-4 min-[400px]:px-4 sm:px-5 relative">
        <div
          className="w-full max-w-[320px] sm:max-w-[360px] min-[480px]:max-w-[400px] aspect-[320/374] opacity-100 flex flex-col rounded-[20px] overflow-hidden shadow-lg relative bg-white"
          onMouseEnter={hoverOn}
          onMouseLeave={hoverOff}
        >
          {/* Mobile Background */}
          {mobileBgImage && (
            <div className="absolute inset-0 z-0">
              <Image
                src={mobileBgImage}
                alt={t("common", "images.mobileBackground")}
                fill
                className="object-cover object-top"
              />
            </div>
          )}

          {/* Content Wrapper — fills fixed aspect box; carousel grows, button stays pinned */}
          <div className="relative z-10 flex flex-col flex-1 min-h-0 items-center w-full h-full pt-6 sm:pt-2">
            {/* Carousel (Includes Header Text) */}
            <div
              className="flex flex-grow w-full items-start justify-start mb-0"
              onMouseEnter={hoverOn}
              onMouseLeave={hoverOff}
            >
              {isLoading ? (
                <div className="w-full flex flex-col items-center justify-center py-8">
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "150px",
                      height: "24px",
                      mb: 3,
                    }}
                  />
                  <DsSkeleton
                    variant="circular"
                    animation="wave"
                    sx={{
                      width: "150px",
                      height: "150px",
                    }}
                  />
                </div>
              ) : (
                <CircularCarousel
                  items={carouselItems.length > 0 ? carouselItems : []}
                  headerTitle={dealsHeader}
                  headerTextColour={headerTextColour}
                  onActiveChange={handleActiveProductChange}
                  onItemClick={(item) => handleBuyNowClick(item.id as number)}
                  paused={isHovering}
                  autoplayInterval={5000}
                  scrollDuration={40}
                  showItemPoints={!isUnlockState}
                />
              )}
            </div>

            {/* Mobile Button - Bottom Docked */}
            {isLoading ? (
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: "56px",
                }}
              />
            ) : (
              <>
                {showTimer && (
                  <div
                    className="w-full flex flex-col items-center justify-center pb-2 cursor-pointer"
                    onClick={() => handleBuyNowClick()}
                  >
                    <CountdownTimer
                      endDate={dealAttributes.endDate}
                      className="mt-0 scale-90 origin-center"
                    />
                  </div>
                )}
                <button
                  onClick={() => handleBuyNowClick()}
                  className="w-full h-[52px] flex items-center justify-center gap-2 text-white text-base font-semibold bg-[#9D1453] active:bg-[#850f41] rounded-b-[20px]"
                >
                  {isUnlockState ? (
                    <>
                      <RiLockLine size={20} className="mr-1" />
                      {t("store", "dealsOfTheDay.unlockPrice") || "Unlock Price"}
                    </>
                  ) : (
                    t("product", "productPage.buyNow")
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DealsOfTheWeek;
