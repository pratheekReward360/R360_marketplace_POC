/**
 * PointsCategoryTriard Component
 *
 * A landing page component that displays user points/miles balance and category navigation.
 * Features:
 * - CMS-driven category data from AxisLandingPage category tile
 * - Dynamic banner images from CMS with fallbacks
 * - Smart navigation (internal routes vs external URLs)
 * - Responsive design with mobile/desktop variants
 * - Currency toggle (Points/Miles) for logged-in users
 * - Animated promo strip rotation
 */
"use client";
import React, { useState, type ReactNode } from "react";
import Image from "next/image";
import ImageWithFallback from "@/components/ImageWithFallback";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { useGetCartItemsCount } from "@/apis/lms/cartApis";
import { RiArrowRightLine, RiShoppingCartLine } from "@remixicon/react";
import { useAuthStore } from "@/app/(login)/authStore";
import { useGetLandingPageData } from "@/apis/cms/cmsApis";
import { getPointsBanner, getPointsBannerImageUrls } from "@/lib/landingPageBanner";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton, DsAvatar } from "@am92/react-design-system";
import { formatPoints, shouldShowCurrency } from "@/lib/utils";
import { formatLastLoginDate } from "@/lib/dateUtils";
import ProfileExpiringBalance from "@/components/ProfileExpiringBalance";
import { useSyncProfileCurrency } from "@/hooks/useSyncProfileCurrency";
import { properPath } from "@/lib/pathUtils";
import { useTravelEdgeRedirection } from "@/hooks/useTravelEdgeRedirection";
import { usePlatformRedirection } from "@/hooks/usePlatformRedirection";
import { getPocPlatform, POC_PLATFORMS } from "@/lib/pocPlatforms";
import { DrawerClose, DrawerContent, DrawerHeader, DrawerRoot } from "@/components/ui/drawer";
import { useLandingPageInitialData } from "@/Provider/LandingPageInitialDataProvider";
import { ChevronRight, X } from "lucide-react";

interface PointsCategoryTriardProps {
  skipBannerImages?: boolean;
  bannerImageLayer?: ReactNode;
}

const PointsCategoryTriard = ({
  skipBannerImages = false,
  bannerImageLayer,
}: PointsCategoryTriardProps) => {
  const { t } = useContent();
  const router = useRouter();
  const { isLoggedIn, isLoggingIn, isInMobileApp } = useAuthStore();
  const { handleLogin, handleLogout } = useAuthHelper();
  const { activeCurrency, setActiveCurrency, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } =
    useActiveCurrency();
  const { data: cartItemsCount } = useGetCartItemsCount({ currencyType: activeCurrency });
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { data: landingPageData, isLoading: isLoadingLandingPage } = useGetLandingPageData();
  const landingPageInitialData = useLandingPageInitialData();
  const resolvedLandingPageData = landingPageData ?? landingPageInitialData;

  const { data: profileSummary, isLoading: isLoadingProfile } = useGetProfileSummary();

  const { redirectToTravelEdge, travelEdgeOverlay } = useTravelEdgeRedirection();
  const { redirectToPlatform, platformOverlay } = usePlatformRedirection();

  const showMobileAppChrome = isInMobileApp;

  // Sync profile currency data with context
  useSyncProfileCurrency(profileSummary);

  const availablePoints = profileSummary?.pointsInfo?.available || 0;
  const availableMiles = profileSummary?.milesInfo?.available || 0;

  const fullname = [
    profileSummary?.personalInfo?.firstName || "",
    profileSummary?.personalInfo?.lastName || "",
  ]
    .filter(Boolean)
    .join(" ");

  const [promoIndex, setPromoIndex] = React.useState(0);

  // Get promo texts from categoryTile
  const promoHeader = resolvedLandingPageData?.categoryTile?.header;
  const promoSubHeader = resolvedLandingPageData?.categoryTile?.subHeader;

  // Determine if we should show promo rotation (only if both header and subHeader exist)
  const shouldRotatePromo = Boolean(promoHeader && promoSubHeader);

  // Get the current promo text based on index
  const getCurrentPromoText = () => {
    // If both header and subHeader exist, rotate between them
    if (shouldRotatePromo) {
      return promoIndex === 0 ? promoHeader : promoSubHeader;
    }
    // If only header exists, show it
    if (promoHeader) {
      return promoHeader;
    }
    // If only subHeader exists, show it
    if (promoSubHeader) {
      return promoSubHeader;
    }
    // Fallback to translation if API data not available
    return promoIndex === 0
      ? t("landing-page", "pointsCategoryTriard.promo.creditCard")
      : t("landing-page", "pointsCategoryTriard.promo.debitCard");
  };

  // Type definitions for categories
  interface Category {
    id: string;
    label: string;
    icon: string;
    link: string;
  }

  // Utility function to determine if a link is external
  const isExternalUrl = (url: string | null | undefined): boolean => {
    if (!url || typeof url !== "string") return false;
    return url.startsWith("http://") || url.startsWith("https://");
  };

  // Utility function to extract category ID from internal links
  const getCategoryId = (link: string | null | undefined): string => {
    if (!link || typeof link !== "string") return "unknown";
    if (isExternalUrl(link)) {
      return link.toLowerCase().includes("travel") ? "travel" : "external";
    }
    return link.replace("/", "") || "unknown";
  };

  // Function to get categories from CMS data with fallbacks
  const getCategoriesFromCMS = (): Category[] => {
    const cmsCategories = resolvedLandingPageData?.categoryTile?.categories;

    if (!cmsCategories || cmsCategories.length === 0) {
      return [];
    }

    // Map CMS data to our category structure, then add the two new platforms
    return [...cmsCategories, ...POC_PLATFORMS]
      .map((category) => {
        const link = category.link ?? "";
        const iconUrl = category.imageUrl ?? "";
        const label = category.label?.trim();

        if (!label || !iconUrl) {
          return undefined;
        }

        return {
          id: getCategoryId(link),
          label,
          icon:
            iconUrl.startsWith("/") && !iconUrl.startsWith("//") ? properPath(iconUrl) : iconUrl,
          link: link || "#",
        } satisfies Category;
      })
      .filter((category): category is Category => Boolean(category));
  };

  const pointsBanner = React.useMemo(
    () => getPointsBanner(resolvedLandingPageData),
    [resolvedLandingPageData]
  );

  const bannerHeader = pointsBanner?.header?.trim();
  const bannerSubHeader = pointsBanner?.subHeader?.trim();

  // Memoize banner subtitle line splitting to avoid recalculating on every render
  const formattedSubHeader = React.useMemo(() => {
    if (!bannerSubHeader) return null;
    const words = bannerSubHeader.split(" ");
    const splitPoint = Math.ceil(words.length * 0.6);
    return {
      firstLine: words.slice(0, splitPoint).join(" "),
      secondLine: words.slice(splitPoint).join(" "),
    };
  }, [bannerSubHeader]);

  const { desktopBannerSrc, mobileBannerSrc } = React.useMemo(
    () => getPointsBannerImageUrls(pointsBanner),
    [pointsBanner]
  );

  React.useEffect(() => {
    // Only rotate if both header and subHeader are available
    if (!shouldRotatePromo) return;

    const interval = setInterval(() => {
      setPromoIndex((prev) => (prev === 0 ? 1 : 0));
    }, 4000); // rotates every 4s
    return () => clearInterval(interval);
  }, [shouldRotatePromo]);

  // Animations
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: 0.3, staggerChildren: 0.2 },
    },
    exit: { opacity: 0, transition: { duration: 0.2 } },
  };

  const slideDownVariants = {
    hidden: { y: -40, opacity: 0, scale: 0.9 },
    visible: {
      y: 0,
      opacity: 1,
      scale: 1,
      transition: { type: "spring", stiffness: 120, damping: 18 },
    },
  };

  const handleCategoryNavigation = (category: Category) => {
    if (!category.link || category.link === "#") {
      return;
    }

    if (category.id === "travel") {
      redirectToTravelEdge();
      return;
    }

    if (isExternalUrl(category.link)) {
      window.location.assign(category.link);
    } else {
      router.push(category.link);
    }
  };

  // New platforms are links laid over their tile, so the keyboard and "open in new tab"
  // work. A normal click shows the "Redirecting to ..." message first.
  const renderPlatformLink = (category: Category) => {
    const platform = getPocPlatform(category.link);
    if (!platform) return null;
    return (
      <a
        href={properPath(category.link)}
        aria-label={category.label}
        className="absolute inset-0 z-10 rounded-[8px]"
        onClick={(event) => {
          event.stopPropagation();
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          redirectToPlatform({ label: platform.label, href: properPath(category.link) });
        }}
      />
    );
  };

  // Get categories from CMS with fallback to hardcoded values
  const categories = React.useMemo(() => getCategoriesFromCMS(), [resolvedLandingPageData, t]);

  // Banner CMS data must not wait for profile/auth resolution.
  const isBannerDataLoading = isLoadingLandingPage && !resolvedLandingPageData;
  const isProfileOverlayLoading = isLoggedIn && (isLoadingProfile || isLoggingIn);

  if (isBannerDataLoading) {
    return (
      <div className="w-full max-w-[1200px] mx-auto md:pt-4">
        {/* Banner Skeleton */}
        <div className="relative w-full min-h-[280px] sm:min-h-[440px] xl:min-h-[400px] flex flex-col overflow-hidden md:rounded-[16px]">
          <DsSkeleton
            variant="rectangular"
            animation="wave"
            sx={{
              width: "100%",
              minHeight: { xs: "280px", sm: "440px", xl: "400px" },
              borderRadius: { xs: 0, md: "16px" },
            }}
          />
          {/* Centered Content Skeleton */}
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 py-8">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: { xs: "80%", md: "60%" },
                height: { xs: "40px", md: "60px" },
                mb: 2,
              }}
            />
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: { xs: "70%", md: "50%" },
                height: { xs: "30px", md: "40px" },
                mb: 3,
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: { xs: "200px", md: "250px" },
                height: { xs: "46px", md: "52px" },
                borderRadius: "8px",
              }}
            />
          </div>

          {/* Categories Skeleton - Desktop */}
          <div className="hidden sm:block absolute left-1/2 -translate-x-1/2 bottom-0 w-[95%] max-w-[1150px] z-20 bg-[#F1F4F7] backdrop-blur p-4 rounded-t-lg">
            <div className="bg-[#F1F4F7] text-center relative h-[52px] flex items-center justify-center mb-4">
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "60%",
                  height: "24px",
                }}
              />
            </div>
            <div className="grid grid-cols-5 gap-2 xl:gap-3 pt-6 md:pt-1">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-start gap-1 px-3 py-3 rounded-[8px] bg-white"
                >
                  <DsSkeleton
                    variant="circular"
                    animation="wave"
                    sx={{
                      width: "64px",
                      height: "64px",
                    }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "60px",
                      height: "20px",
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Categories Skeleton - Mobile */}
        <div className="sm:hidden pt-3 px-3 py-3 bg-white rounded-lg">
          <div className="bg-[#EBF0F9] text-center rounded-sm py-3 px-3 border-b border-[#F5F5F5] mb-4">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: "70%",
                height: "20px",
                mx: "auto",
              }}
            />
          </div>
          <div className="grid grid-cols-5 gap-x-1 w-full py-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="min-w-0">
                <div className="flex flex-col items-center p-1">
                  <DsSkeleton
                    variant="circular"
                    animation="wave"
                    sx={{
                      width: "64px",
                      height: "64px",
                      mb: 1,
                    }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "50px",
                      height: "14px",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!desktopBannerSrc && !mobileBannerSrc) {
    return null;
  }

  return (
    <div className="w-full max-w-[1200px] mx-auto pt-0 md:pt-4">
      {travelEdgeOverlay}
      {platformOverlay}
      {/* Banner */}
      <div className="relative w-full min-h-[280px] h-70 sm:h-[440px] xl:h-[400px] flex flex-col overflow-hidden md:rounded-[16px]">
        {bannerImageLayer}
        {/* Desktop Image */}
        {!skipBannerImages && desktopBannerSrc && (
          <Image
            src={desktopBannerSrc}
            alt={t("landing-page", "pointsCategoryTriard.banner.alt")}
            fill
            className="hidden md:block object-fit z-0 rounded-[16px]"
            priority
            fetchPriority="high"
            sizes="(min-width: 768px) 1200px"
          />
        )}
        {/* Mobile Image */}
        {!skipBannerImages && mobileBannerSrc && (
          <Image
            src={mobileBannerSrc}
            alt={t("landing-page", "pointsCategoryTriard.banner.mobileAlt")}
            fill
            className="block md:hidden object-cover min-h-[16rem]"
            priority
            fetchPriority="high"
            sizes="100vw"
          />
        )}

        {/* Mobile App Header - Only shown in mobile app mode on mobile screens */}
        {showMobileAppChrome && (
          <div className="absolute top-0 left-0 right-0 z-20 px-5 pt-4">
            <div className="flex items-center justify-between">
              {/* EDGE REWARDS Branding */}
              <span className="text-white font-bold text-sm italic tracking-wide">
                EDGE REWARDS
              </span>
              {/* Action Buttons */}
              <div className="flex items-center gap-3">
                {/* Cart Button */}
                <Link
                  href="/cart"
                  className="w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center relative"
                  aria-label={t("header", "profile.shoppingCart")}
                >
                  <RiShoppingCartLine className="w-5 h-5 text-gray-700" />
                  {cartItemsCount ? (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-pink-600 text-white text-xs rounded-full flex items-center justify-center font-semibold">
                      {cartItemsCount}
                    </span>
                  ) : null}
                </Link>
                {/* Profile Button */}
                <button
                  onClick={() => setIsProfileOpen(true)}
                  className="w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center"
                  aria-label={t("header", "profile.userAccount")}
                >
                  <DsAvatar ds-size="S" ds-variant="icon" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Centered Content */}
        <div className="relative inset-0 z-10 flex flex-col items-center justify-center px-6 py-8 text-center md:items-center md:justify-start md:px-8 md:pt-6 md:pb-6 md:text-center">
          <AnimatePresence mode="wait">
            {!isLoggedIn ? (
              <motion.div
                key="pre-login"
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col items-center"
              >
                <motion.div
                  initial={{ y: 0, opacity: 1 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.6 }}
                  className="flex w-full flex-col items-center gap-4 mb-4 md:mb-6"
                >
                  {bannerHeader ? (
                    <>
                      <motion.h2 className="text-white text-[32px] leading-snug md:text-5xl md:leading-tight">
                        {bannerHeader}
                      </motion.h2>
                      {formattedSubHeader && (
                        <motion.p className="text-[#F9F9F9] opacity-70 text-[14px] leading-relaxed md:text-xl">
                          <span className="block">{formattedSubHeader.firstLine}</span>
                          <span className="block">{formattedSubHeader.secondLine}</span>
                        </motion.p>
                      )}
                    </>
                  ) : (
                    <>
                      <motion.h2 className="text-white text-[32px] leading-snug md:text-5xl md:leading-tight">
                        {t("landing-page", "pointsCategoryTriard.preLogin.title")}
                      </motion.h2>
                      <motion.p
                        className="md:hidden text-white text-[14px]"
                        dangerouslySetInnerHTML={{
                          __html: t("landing-page", "pointsCategoryTriard.preLogin.titleMobile"),
                        }}
                      />
                    </>
                  )}
                </motion.div>

                <motion.div className="relative">
                  <Button
                    id="banner-login-button"
                    size="icon-sm"
                    onClick={handleLogin}
                    className="text-[#A11450] font-semibold shadow-lg h-[46px] sm:h-[52px] border border-[#E5E5E5] px-20 text-sm sm:text-base bg-white hover:bg-[#F9EBEF] transition-colors flex items-center gap-2"
                  >
                    {t("landing-page", "pointsCategoryTriard.preLogin.loginButton")}
                    <RiArrowRightLine className="h-4 w-4" style={{ color: "#97144D" }} />
                  </Button>
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1 w-1/2 h-[2px] bg-white/40 rounded-full blur-sm"></div>
                </motion.div>
              </motion.div>
            ) : isProfileOverlayLoading ? (
              <div className="flex flex-col items-center mt-10 md:mt-8 gap-4">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: { xs: "180px", md: "240px" },
                    height: { xs: "48px", md: "56px" },
                  }}
                />
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: { xs: "200px", md: "250px" },
                    height: { xs: "36px", md: "40px" },
                    borderRadius: "8px",
                  }}
                />
              </div>
            ) : (
              <motion.div
                key="post-login"
                variants={containerVariants}
                initial="visible"
                animate="visible"
                exit="exit"
                className="flex flex-col items-center mt-10 md:mt-8"
              >
                {ifCustomerCanSeePoints && ifCustomerCanSeeMiles && (
                  <motion.div
                    id="points-miles-toggle"
                    variants={slideDownVariants}
                    className="relative bg-white/95 backdrop-blur rounded-full flex shadow-lg mb-6 p-1 w-[260px] max-w-full"
                  >
                    {/* Sliding background indicator */}
                    <motion.div
                      className="absolute top-1 bottom-1 rounded-full bg-[#A11450] shadow-md"
                      style={{
                        width: "calc(50% - 4px)",
                      }}
                      animate={{
                        left: activeCurrency === CurrencyType.Points ? "4px" : "50%",
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 30,
                      }}
                    />

                    {[
                      {
                        type: CurrencyType.Points,
                        label: t("landing-page", "pointsCategoryTriard.postLogin.points"),
                      },
                      {
                        type: CurrencyType.EDGEMiles,
                        label: t("landing-page", "pointsCategoryTriard.postLogin.miles"),
                      },
                    ].map((currency) => {
                      if (
                        !shouldShowCurrency(
                          currency.type,
                          ifCustomerCanSeePoints,
                          ifCustomerCanSeeMiles
                        )
                      ) {
                        return null;
                      }

                      return (
                        <button
                          key={currency.type}
                          id={
                            currency.type === CurrencyType.Points
                              ? "points-toggle-button"
                              : "miles-toggle-button"
                          }
                          onClick={() => setActiveCurrency(currency.type)}
                          className={`relative z-10 flex-1 px-6 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 ${
                            activeCurrency === currency.type ? "text-white" : "text-[#710840]"
                          }`}
                        >
                          {currency.label}
                        </button>
                      );
                    })}
                  </motion.div>
                )}

                {/* Balance */}
                <motion.div variants={slideDownVariants} className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center shadow-lg">
                    <ActiveCurrencyIcon size={28} />
                  </div>
                  <div className="text-[36px] md:text-[48px] text-white leading-none font-semibold">
                    {activeCurrency === CurrencyType.EDGEMiles
                      ? formatPoints(availableMiles)
                      : formatPoints(availablePoints)}
                  </div>
                </motion.div>

                {/* View Summary */}
                <motion.div variants={slideDownVariants}>
                  <Button
                    id="view-summary-button"
                    onClick={() => router.push("/points-summary")}
                    className="rounded-sm text-[#97144D] 
                           px-8 py-2 font-semibold shadow-md border border-[#E2E2E2] 
                           tracking-wide text-xs sm:text-sm flex items-center rounded-lg gap-2"
                    style={{
                      background: "linear-gradient(180deg, #FFEFEF 0%, #FFF 100%)",
                      mixBlendMode: "soft-light",
                    }}
                  >
                    {t("landing-page", "pointsCategoryTriard.postLogin.viewSummary")}
                    <RiArrowRightLine className="h-4 w-4" style={{ color: "#A11450" }} />
                  </Button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Categories with Animated Promo Strip - Desktop only */}
        <div className="absolute hidden sm:block left-1/2 -translate-x-1/2 bottom-0 w-[95%] max-w-[1150px] z-20 bg-[#F1F4F7] backdrop-blur p-3 rounded-t-lg overflow-hidden">
          {/* Promo Strip */}
          <div className="bg-[#F1F4F7] text-center relative h-[46px] flex items-center justify-center">
            {/* Star SVGs with solid fill */}
            <svg
              className="absolute left-1/2 -translate-x-[200px] top-0 -translate-y-2 w-4 h-4"
              viewBox="0 0 16 16"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
            >
              <path
                d="M8 0L8.97298 7.02702L16 8L8.97298 8.97298L8 16L7.02702 8.97298L0 8L7.02702 7.02702L8 0Z"
                fill="#282828"
              />
            </svg>
            <svg
              className="absolute right-1/2 translate-x-[200px] bottom-0 translate-y-1 w-4 h-4"
              viewBox="0 0 16 16"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
            >
              <path
                d="M8 0L8.97298 7.02702L16 8L8.97298 8.97298L8 16L7.02702 8.97298L0 8L7.02702 7.02702L8 0Z"
                fill="#282828"
              />
            </svg>
            <AnimatePresence mode="wait">
              <motion.p
                key={promoIndex}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ duration: 0.6 }}
                className="text-black font-normal text-lg sm:text-xl px-1"
              >
                <span
                  dangerouslySetInnerHTML={{
                    __html: getCurrentPromoText() || "",
                  }}
                />
              </motion.p>
            </AnimatePresence>
          </div>

          {/* Categories for Desktop */}
          <div className="grid grid-cols-5 gap-2 xl:gap-3 pt-3 md:pt-1">
            {categories.map((cat) => (
              <motion.div
                key={cat.id}
                id={`category-${cat.id}`}
                transition={{ type: "spring", stiffness: 200, damping: 14 }}
                onClick={() => handleCategoryNavigation(cat)}
                className="group relative flex flex-col xl:flex-row items-center justify-center gap-1 px-1 py-2 cursor-pointer rounded-[8px] bg-white"
              >
                {renderPlatformLink(cat)}
                <ImageWithFallback
                  src={cat.icon}
                  alt={cat.label}
                  width={64}
                  height={64}
                  className="h-11 w-11 shrink-0 transition-transform duration-300 group-hover:scale-110 opacity-100 xl:h-10 xl:w-10"
                />
                <span className="text-center text-[13px] leading-tight text-black md:text-[15px] xl:whitespace-nowrap">
                  {cat.label}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile-specific Bottom Categories with Promo Strip - shown below banner */}
      <div className="sm:hidden pt-3 px-5 bg-white rounded-lg overflow-hidden">
        {/* Promo Strip */}
        <div className="bg-[#EBF0F9] text-center rounded-sm h-[46px] py-3 px-3 border-b border-[#F5F5F5] relative">
          {/* Star SVGs with solid fill (mobile) */}
          <svg
            className="absolute left-1/2 -translate-x-[120px] top-0 -translate-y-1 w-3 h-3"
            viewBox="0 0 16 16"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
          >
            <path
              d="M8 0L8.97298 7.02702L16 8L8.97298 8.97298L8 16L7.02702 8.97298L0 8L7.02702 7.02702L8 0Z"
              fill="#282828"
            />
          </svg>
          <svg
            className="absolute right-1/2 translate-x-[120px] bottom-0 translate-y-1 w-3 h-3"
            viewBox="0 0 16 16"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
          >
            <path
              d="M8 0L8.97298 7.02702L16 8L8.97298 8.97298L8 16L7.02702 8.97298L0 8L7.02702 7.02702L8 0Z"
              fill="#282828"
            />
          </svg>
          <AnimatePresence mode="wait">
            <motion.p
              key={promoIndex}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="text-black font-normal text-xs md:text-lg leading-tight px-4"
            >
              <span
                dangerouslySetInnerHTML={{
                  __html: getCurrentPromoText() || "",
                }}
              />
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Categories for Mobile - horizontal layout similar to LandingCategory */}
        <div className="grid grid-cols-5 gap-x-1 w-full pt-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              id={`category-${cat.id}-mobile`}
              onClick={() => handleCategoryNavigation(cat)}
              className="min-w-0"
            >
              <div className="group relative flex flex-col items-center cursor-pointer">
                {renderPlatformLink(cat)}
                <div className="mb-1 w-12 h-12 rounded-[14px] border border-[#F1F1F1] bg-white p-0.5 opacity-100 flex items-center justify-center gap-2">
                  <ImageWithFallback
                    src={cat.icon}
                    alt={cat.label}
                    width={56}
                    height={56}
                    className="object-contain transition-transform duration-300 group-hover:scale-110 opacity-100"
                  />
                </div>
                <span className="mt-1 text-center text-[11px] font-semibold leading-tight text-[#282828]">
                  {cat.label}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile App Profile Drawer - Only in mobile app mode */}
      {showMobileAppChrome && (
        <DrawerRoot
          open={isProfileOpen}
          onOpenChange={setIsProfileOpen}
          direction="bottom"
          modal={true}
        >
          <DrawerContent className="max-h-[85vh] rounded-t-xl bg-white overflow-hidden">
            {/* Close Button */}
            <DrawerHeader className="absolute top-2 right-2 z-20">
              <h2 className="sr-only">{t("header", "profile.profileOptions")}</h2>
              <DrawerClose asChild>
                <button
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors duration-200"
                  aria-label={t("header", "profile.closeProfile")}
                >
                  <X className="w-5 h-5" />
                </button>
              </DrawerClose>
            </DrawerHeader>

            {/* Profile Card Section */}
            <div className="relative w-full min-h-[220px] py-4">
              <div
                className="absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage: `url('${properPath("/assets/ProfiledropdownBG.png")}')`,
                }}
              ></div>

              <div className="relative z-10 flex flex-col items-center justify-center h-full text-center">
                <div className="mb-3">
                  <DsAvatar ds-size="XXL" ds-variant="text" />
                </div>
                <h2 className="text-lg font-bold text-[#7C1C3A]">{fullname}</h2>
                <p className="text-xs text-gray-600">
                  Customer ID: {profileSummary?.programCustomerId}
                </p>
                {profileSummary?.personalInfo?.lastLoginDate != null && (
                  <p className="text-xs text-gray-600 mt-0.5">
                    {t("common", "labels.lastLoggedInLabel")}{" "}
                    {formatLastLoginDate(profileSummary.personalInfo.lastLoginDate)}
                  </p>
                )}

                {/* Points/Miles Toggle in Profile */}
                <div className="relative bg-white/95 backdrop-blur rounded-full flex shadow-lg p-1 w-full max-w-[280px] mt-4">
                  {/* Sliding background for dual-currency toggle */}
                  {ifCustomerCanSeePoints && ifCustomerCanSeeMiles && (
                    <div
                      className="absolute top-1 bottom-1 rounded-full bg-[#A11450] shadow-md transition-all duration-300 ease-in-out"
                      style={{
                        width: "calc(50% - 4px)",
                        left: activeCurrency === CurrencyType.Points ? "4px" : "50%",
                      }}
                    />
                  )}
                  {/* Full-width background for single-currency display */}
                  {((ifCustomerCanSeePoints && !ifCustomerCanSeeMiles) ||
                    (!ifCustomerCanSeePoints && ifCustomerCanSeeMiles)) && (
                    <div className="absolute top-1 bottom-1 left-1 right-1 rounded-full bg-[#A11450]" />
                  )}
                  {ifCustomerCanSeePoints && (
                    <button
                      onClick={() => setActiveCurrency(CurrencyType.Points)}
                      className={`relative z-10 flex-1 px-4 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center justify-center gap-2 ${
                        activeCurrency === CurrencyType.Points
                          ? "text-white"
                          : ifCustomerCanSeeMiles
                            ? "text-[#710840]"
                            : "text-white"
                      }`}
                    >
                      <ActiveCurrencyIcon currency={CurrencyType.Points} size={16} />
                      <span>{formatPoints(availablePoints)}</span>
                    </button>
                  )}
                  {ifCustomerCanSeeMiles && (
                    <button
                      onClick={() => setActiveCurrency(CurrencyType.EDGEMiles)}
                      className={`relative z-10 flex-1 px-4 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center justify-center gap-2 ${
                        activeCurrency === CurrencyType.EDGEMiles
                          ? "text-white"
                          : ifCustomerCanSeePoints
                            ? "text-[#710840]"
                            : "text-white"
                      }`}
                    >
                      <ActiveCurrencyIcon currency={CurrencyType.EDGEMiles} size={16} />
                      <span>{formatPoints(availableMiles)}</span>
                    </button>
                  )}
                </div>

                <ProfileExpiringBalance
                  pointsInfo={profileSummary?.pointsInfo}
                  milesInfo={profileSummary?.milesInfo}
                  isLoading={isLoadingProfile || isLoggingIn}
                />
              </div>
            </div>

            {/* Menu List */}
            <div className="divide-y divide-gray-100">
              {[
                { href: "/order-history", label: t("header", "menu.myOrders") },
                { href: "/wishlist", label: t("common", "labels.wishlist") },
                { href: "/points-summary", label: t("header", "menu.pointsSummary") },
                { href: "/faq", label: t("header", "menu.help") },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors duration-200"
                >
                  <span className="text-sm text-gray-900 font-medium">{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-gray-400" />
                </Link>
              ))}
            </div>
          </DrawerContent>
        </DrawerRoot>
      )}
    </div>
  );
};

export default PointsCategoryTriard;
