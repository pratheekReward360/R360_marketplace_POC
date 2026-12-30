"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RiShoppingCartLine, RiSearchLine, RiHome2Line } from "@remixicon/react";
import { DsAvatar } from "@am92/react-design-system";
import { useAuthStore } from "@/app/(login)/authStore";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { useGetCartItemsCount } from "@/apis/lms/cartApis";
import { CurrencyType } from "@/apis/lms/entities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import MobileSearchOverlay from "@/components/MobileSearchOverlay";
import { useContent } from "@/Provider/ContentProvider";
import { formatPoints } from "@/lib/utils";
import { formatLastLoginDate } from "@/lib/dateUtils";
import ProfileExpiringBalance from "@/components/ProfileExpiringBalance";
import { DrawerClose, DrawerContent, DrawerHeader, DrawerRoot } from "@/components/ui/drawer";
import { ChevronRight, X } from "lucide-react";

import { properPath } from "@/lib/pathUtils";

/**
 * Mobile App Header Component
 *
 * Renders a custom mobile-specific header for secondary pages (Store/Vouchers)
 * when the user accesses the app through the native mobile app (isInMobileApp = true).
 *
 * The home page header is handled by PointsCategoryTriard component.
 */
const MobileAppHeader: React.FC = () => {
  const { t } = useContent();
  const pathname = usePathname();
  const router = useRouter();
  const { isInMobileApp, isLoggingIn } = useAuthStore();

  const { activeCurrency, setActiveCurrency, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } =
    useActiveCurrency();

  const { data: profileSummary, isLoading: isLoadingProfileQuery } = useGetProfileSummary();
  // On refresh, isLoggedIn starts false → query is disabled → isLoading is false
  // while data is undefined. Treat isLoggingIn as loading to avoid showing 0 values.
  const isLoadingProfile = isLoadingProfileQuery || isLoggingIn;
  const { data: cartItemsCount } = useGetCartItemsCount({ currencyType: activeCurrency });

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Determine which page we're on
  const isHomePage = pathname === "/" || pathname === "";
  const isStorePage = pathname === "/store" || pathname.startsWith("/store/");
  const isVouchersPage = pathname === "/vouchers" || pathname.startsWith("/vouchers/");
  const isPaymentPage = pathname === "/payment" || pathname.startsWith("/payment/");

  // Don't render if not in mobile app mode OR if on home page (handled by PointsCategoryTriard)
  // Also hide on payment page where its own flow controls the header.
  if (!isInMobileApp || isHomePage || isPaymentPage) {
    return null;
  }

  const availablePoints = profileSummary?.pointsInfo?.available || 0;
  const availableMiles = profileSummary?.milesInfo?.available || 0;

  const fullname = [
    profileSummary?.personalInfo?.firstName || "",
    profileSummary?.personalInfo?.lastName || "",
  ]
    .filter(Boolean)
    .join(" ");

  // Profile Drawer — inlined to avoid re-mount on parent re-render
  // (Defining as a nested component caused the drawer to close on every
  // points/miles toggle because React saw a new component identity each render.)
  const profileDrawerContent = (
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
                  {isLoadingProfile ? (
                    <span className="inline-block w-12 h-4 bg-white/30 rounded animate-pulse" />
                  ) : (
                    <span>{formatPoints(availablePoints)}</span>
                  )}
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
                  {isLoadingProfile ? (
                    <span className="inline-block w-12 h-4 bg-white/30 rounded animate-pulse" />
                  ) : (
                    <span>{formatPoints(availableMiles)}</span>
                  )}
                </button>
              )}
            </div>

            <ProfileExpiringBalance
              pointsInfo={profileSummary?.pointsInfo}
              milesInfo={profileSummary?.milesInfo}
              isLoading={isLoadingProfile}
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
  );

  // SECONDARY PAGE HEADER (Store/Vouchers)
  return (
    <>
      {/* Header Bar */}
      <div className="w-full bg-white px-5 py-3 border-b border-[#F1F1F1]">
        <div className="flex items-center justify-between">
          {/* Left: Home Button + Title */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/")}
              className="w-9 h-9 rounded-full border-2 border-[#FFBDD9] bg-[#FEF2F2] flex items-center justify-center"
              aria-label="Go to Home"
            >
              <RiHome2Line className="w-5 h-5 text-[#A11450]" />
            </button>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-3">
            <Link
              href="/cart"
              className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center relative"
              aria-label={t("header", "profile.shoppingCart")}
            >
              <RiShoppingCartLine className="w-5 h-5 text-gray-700" />
              {cartItemsCount ? (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-pink-600 text-white text-xs rounded-full flex items-center justify-center font-semibold">
                  {cartItemsCount}
                </span>
              ) : null}
            </Link>
            <button
              onClick={() => setIsProfileOpen(true)}
              className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center"
              aria-label={t("header", "profile.userAccount")}
            >
              <DsAvatar ds-size="S" ds-variant="icon" />
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar - Hidden when in mobile app mode */}
      {!isInMobileApp && (isStorePage || isVouchersPage) && (
        <div className="w-full bg-white px-5 py-3">
          <button
            onClick={() => setIsSearchOpen(true)}
            className="relative w-full flex items-center"
          >
            <div className="relative w-full">
              <RiSearchLine className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <div className="pl-12 pr-4 py-2 text-sm w-full rounded-full border border-gray-200 bg-white text-gray-400 text-left">
                {t("common", "labels.searchPlaceholder") || "Search products or brands"}
              </div>
            </div>
          </button>
        </div>
      )}

      <MobileSearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      {profileDrawerContent}
    </>
  );
};

export default MobileAppHeader;
