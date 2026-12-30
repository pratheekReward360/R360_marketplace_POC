"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "@/components/ImageWithFallback";
import { ChevronRight, X } from "lucide-react";
import { RiSearchLine, RiShoppingCartLine } from "@remixicon/react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import PointsMilesSelection from "@/components/PointsMilesSelection";
import ProfileDropdown from "@/components/ProfileDropdown";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { CurrencyType } from "@/apis/lms/entities";

import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DrawerClose, DrawerContent, DrawerHeader, DrawerRoot } from "@/components/ui/drawer";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { useAuthStore } from "@/app/(login)/authStore";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetCartItemsCount } from "@/apis/lms/cartApis";
import { useGetLandingPageData } from "@/apis/cms/cmsApis";
const DesktopSearchBar = dynamic(() => import("@/components/DesktopSearchBar"));
import { DsAvatar } from "@am92/react-design-system";
import { useContent } from "@/Provider/ContentProvider";
import LocaleSwitcher from "./LocaleSwitcher";
import { useSyncProfileCurrency } from "@/hooks/useSyncProfileCurrency";
import { useGuestCurrencyAccess } from "@/hooks/useGuestCurrencyAccess";
import { properPath } from "@/lib/pathUtils";
import { formatPoints } from "@/lib/utils";
import { formatLastLoginDate, formatOrderDateShort } from "@/lib/dateUtils";

// Check if locale switcher is enabled via environment variable
const isLocaleSwitcherEnabled = process.env.NEXT_PUBLIC_ENABLE_LOCALE_SWITCHER === "true";

const Header: React.FC = () => {
  const { t, locale } = useContent();
  const { activeCurrency, setActiveCurrency, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } =
    useActiveCurrency();
  const { isLoggedIn, isLoggingIn, isInMobileApp } = useAuthStore();
  const { handleLogin, handleLogout } = useAuthHelper();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  // Add a state to track client-side hydration completion
  const [isClient, setIsClient] = useState(false);

  // Set isClient to true once the component mounts on client
  useEffect(() => {
    setIsClient(true);
  }, []);

  const { data: profileSummary, isLoading: isLoadingProfile } = useGetProfileSummary();

  useSyncProfileCurrency(profileSummary);
  useGuestCurrencyAccess();

  const { data: cartItemsCount } = useGetCartItemsCount({ currencyType: activeCurrency });

  // Fetch landing page data for logos
  const { data: landingPageData } = useGetLandingPageData();

  // Get logo URLs from API or fallback to static assets
  const bankLogoUrl = landingPageData?.header?.logoUrl || properPath("/assets/Bank_logo_white.svg");
  const mobileBankLogoUrl =
    landingPageData?.header?.subLogoUrl || properPath("/assets/mobile_bank_logo.svg");
  const edgeRewardsUrl =
    landingPageData?.header?.imageMediaUrl || properPath("/assets/edgeReward.svg");
  const headerLogoRedirectUrl = landingPageData?.header?.imageHowerLink || "/";
  const edgeRewardRedirectUrl = landingPageData?.header?.imagePath || headerLogoRedirectUrl;
  const isHeaderLogoRedirectExternal =
    headerLogoRedirectUrl.startsWith("http://") || headerLogoRedirectUrl.startsWith("https://");
  const isEdgeRewardRedirectExternal =
    edgeRewardRedirectUrl.startsWith("http://") || edgeRewardRedirectUrl.startsWith("https://");

  const fullname = [
    profileSummary?.personalInfo?.firstName || "",
    profileSummary?.personalInfo?.lastName || "",
  ]
    .filter(Boolean)
    .join(" ");

  const availablePoints = profileSummary?.pointsInfo?.available || 0;
  const availableMiles = profileSummary?.milesInfo?.available || 0;
  const expiringPoints = profileSummary?.pointsInfo?.expiring || 0;
  const pointsExpiryDate = profileSummary?.pointsInfo?.expiryDate;
  const expiringMiles = profileSummary?.milesInfo?.expiring || 0;
  const milesExpiryDate = profileSummary?.milesInfo?.expiryDate;

  return (
    <div className="flex flex-col">
      <header className="header flex relative z-50">
        <div className="logo-container flex items-center relative">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="77"
            height="80"
            fill="none"
            viewBox="0 0 77 80"
            className="absolute -right-[76px] "
          >
            <path
              fill="#A11450"
              d="M0 0h77v12.271a16.25 16.25 0 0 0-12.758 6.185l-38.95 49.366A32 32 0 0 1 .168 80H0z"
            ></path>
          </svg>
        </div>
        <div className="bg-white flex-1 h-[68px] self-end"></div>

        {/* Header Content with Flexbox (overlay) */}
        <div className="absolute top-0 left-0 w-full h-full flex items-center z-10 sm:justify-between">
          {/* Small screens (mobile and small tablets) */}
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0 md:hidden">
            <Link
              href={headerLogoRedirectUrl}
              target={isHeaderLogoRedirectExternal ? "_blank" : undefined}
              rel={isHeaderLogoRedirectExternal ? "noopener noreferrer" : undefined}
              className="flex items-center flex-shrink-0"
            >
              {/* Mobile Logo */}
              <Image
                id="axis-bank-logo-mobile"
                src={mobileBankLogoUrl}
                alt={t("header", "logo.mobileBankAlt")}
                width={24}
                height={20}
                className="object-contain h-[20px] mr-2 w-auto pl-5"
                priority
                unoptimized={process.env.NODE_ENV === "development"}
              />
            </Link>
            {/* Edge Rewards for small screens */}
            <Link
              href={edgeRewardRedirectUrl}
              target={isEdgeRewardRedirectExternal ? "_blank" : undefined}
              rel={isEdgeRewardRedirectExternal ? "noopener noreferrer" : undefined}
              className="flex items-center sm:pt-[10px] sm:pl-4"
            >
              <img
                id="edge-rewards-image-mobile"
                src={edgeRewardsUrl}
                alt={t("header", "logo.edgeRewardsAlt")}
                width={140}
                height={60}
                className="object-contain pl-6 pt-2 h-[36px] sm:h-[22px] md:h-7"
              />
            </Link>
          </div>

          {/* Medium screens layout: keep DOM stable, control via CSS breakpoints */}
          <div className="hidden md:flex lg:hidden items-center w-full">
            {/* Left side - Bank logo + Edge Rewards */}
            <div className="flex items-center flex-shrink-0">
              <Link
                href={headerLogoRedirectUrl}
                target={isHeaderLogoRedirectExternal ? "_blank" : undefined}
                rel={isHeaderLogoRedirectExternal ? "noopener noreferrer" : undefined}
                className="flex items-center"
              >
                {/* Desktop Logo for medium screens */}
                <Image
                  id="axis-bank-logo-desktop"
                  src={bankLogoUrl}
                  alt={t("header", "logo.bankAlt")}
                  width={112}
                  height={28}
                  className="object-contain h-[24px] w-auto pl-4 mr-3"
                  priority
                  unoptimized={process.env.NODE_ENV === "development"}
                />
              </Link>
              {/* Edge Rewards for medium screens */}
              <Link
                href={edgeRewardRedirectUrl}
                target={isEdgeRewardRedirectExternal ? "_blank" : undefined}
                rel={isEdgeRewardRedirectExternal ? "noopener noreferrer" : undefined}
                className="flex items-center ml-13"
              >
                <img
                  id="edge-rewards-image-desktop"
                  src={edgeRewardsUrl}
                  alt={t("header", "logo.edgeRewardsAlt")}
                  width={155}
                  height={21}
                  className="object-contain h-[22px]"
                />
              </Link>
            </div>

            {/* Right side - Search bar for medium screens */}
            <div className="flex flex-grow ml-6 mr-4">
              <div className="relative max-w-[200px] mx-auto">
                <RiSearchLine className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  type="text"
                  placeholder={t("common", "labels.searchPlaceholder")}
                  className="pl-10 pr-4 h-10 w-full bg-gray-100 border border-gray-300 rounded-md text-sm text-left"
                />
              </div>
            </div>
          </div>

          {/* Large screens and above */}
          <div className="hidden lg:flex items-center flex-1 lg:mr-6 xl:mr-8 mt-2">
            {/* Bank Logo for large screens */}
            <Link
              href={headerLogoRedirectUrl}
              target={isHeaderLogoRedirectExternal ? "_blank" : undefined}
              rel={isHeaderLogoRedirectExternal ? "noopener noreferrer" : undefined}
              className="flex-shrink-0"
            >
              <Image
                id="axis-bank-logo"
                src={bankLogoUrl}
                alt={t("header", "logo.bankAlt")}
                width={112}
                height={28}
                className="object-contain h-[28px] w-auto pl-8 lg:pl-[110px] xl:pl-[120px]"
                priority
                unoptimized={process.env.NODE_ENV === "development"}
              />
            </Link>

            {/* Edge Rewards for desktop view */}
            <div className="flex items-center lg:mx-[20px] xl:mx-[40px] flex-shrink-0">
              <Link
                href={edgeRewardRedirectUrl}
                target={isEdgeRewardRedirectExternal ? "_blank" : undefined}
                rel={isEdgeRewardRedirectExternal ? "noopener noreferrer" : undefined}
                className="flex items-center"
              >
                <img
                  id="edge-rewards-image"
                  src={edgeRewardsUrl}
                  alt={t("header", "logo.edgeRewardsAlt")}
                  width={160}
                  height={18}
                  className="object-contain h-[20px] w-auto pl-4"
                />
              </Link>
            </div>

            {/* Search bar for desktop view */}
            <div className="relative flex-grow">
              <DesktopSearchBar className="max-w-[400px] xl:max-w-[400px] lg:max-w-[320px] md:max-w-[250px]" />
            </div>
          </div>

          {/* Desktop Right Actions - Login & Profile */}
          <div className="hidden md:flex items-center md:space-x-1 lg:space-x-2 xl:space-x-4 flex-shrink-0 md:pr-4 lg:pr-16 xl:pr-30 mt-3">
            {isClient && !isLoggedIn ? (
              <>
                <Button
                  id="login-button"
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                  className="bg-[#A11450] text-white hover:bg-[#8B1142] px-6 py-3 h-11 font-medium disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {t("common", "buttons.login")}
                </Button>
                {isLocaleSwitcherEnabled && <LocaleSwitcher />}
              </>
            ) : isClient ? (
              <div className="flex items-center md:gap-1 lg:gap-2 xl:gap-4">
                {/* Points/Miles Selection Dropdown */}
                <PointsMilesSelection
                  availablePoints={availablePoints}
                  availableMiles={availableMiles}
                  expiringPoints={expiringPoints}
                  pointsExpiryDate={pointsExpiryDate}
                  expiringMiles={expiringMiles}
                  milesExpiryDate={milesExpiryDate}
                  isLoading={isLoadingProfile}
                />

                {/* User Profile Dropdown */}
                <div id="profile-icon">
                  <ProfileDropdown
                    userName={fullname}
                    customerId={profileSummary?.programCustomerId || ""}
                    lastLoginDate={profileSummary?.personalInfo?.lastLoginDate}
                    availablePoints={availablePoints}
                    availableMiles={availableMiles}
                    expiringPoints={expiringPoints}
                    pointsExpiryDate={pointsExpiryDate}
                    expiringMiles={expiringMiles}
                    milesExpiryDate={milesExpiryDate}
                    onLogout={() => {
                      // Delay opening the modal to allow the dropdown menu to close properly
                      // and avoid aria-hidden conflicts with focus management.
                      setTimeout(() => setIsLogoutModalOpen(true), 100);
                    }}
                    isLoading={isLoadingProfile}
                  />
                </div>

                {/* Shopping Cart Button */}
                <Link
                  id="cart-icon"
                  href="/cart"
                  className="p-2 lg:p-2.5 xl:p-2.5 rounded-full hover:bg-gray-100 border border-gray-200 relative transition-colors duration-200 flex items-center justify-center"
                  aria-label={t("header", "profile.shoppingCart")}
                >
                  <RiShoppingCartLine className="w-4 h-4 lg:w-4 lg:h-4 xl:w-5 xl:h-5" />
                  {cartItemsCount ? (
                    <span className="absolute -top-1 -right-2 size-5 bg-pink-600 text-white text-xs rounded-full flex items-center justify-center font-semibold">
                      {cartItemsCount}
                    </span>
                  ) : null}
                </Link>

                {isLocaleSwitcherEnabled && <LocaleSwitcher />}
              </div>
            ) : (
              <div className="h-10 w-20">{/* Placeholder for SSR */}</div>
            )}
          </div>

          {/* Mobile Actions - Right Side */}
          <div className="md:hidden flex items-center ml-auto gap-2 sm:gap-3 flex-shrink-0 mr-4">
            {isClient && !isLoggedIn ? (
              <>
                <Button
                  id="login-button-mobile"
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                  className="bg-[#A11450] text-white hover:bg-[#8B1142] px-4 py-2 h-8 font-medium text-sm disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {t("common", "buttons.login")}
                </Button>
                {isLocaleSwitcherEnabled && <LocaleSwitcher />}
              </>
            ) : isClient ? (
              <div className="flex items-center gap-2 sm:gap-3">
                {/* Mobile User Profile Button */}
                <button
                  onClick={() => setIsMenuOpen(true)}
                  className="p-0.5 rounded-full hover:bg-gray-100 border border-gray-200 transition-colors duration-200 flex items-center justify-center"
                  aria-label={t("header", "profile.userAccount")}
                >
                  <DsAvatar ds-size="S" ds-variant="icon" />
                </button>

                {/* Mobile Cart */}
                <Link
                  id="cart-icon-mobile"
                  href="/cart"
                  className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 border border-gray-200 relative transition-colors duration-200 flex items-center justify-center"
                  aria-label={t("header", "profile.shoppingCart")}
                >
                  <RiShoppingCartLine className="w-4 h-4 sm:w-5 sm:h-5" />
                  {cartItemsCount ? (
                    <span className="absolute top-0 right-0 min-w-[20px] h-[20px] px-1.5 translate-x-1/2 -translate-y-1/2 bg-pink-600 text-white text-[11px] font-semibold leading-none rounded-full inline-flex items-center justify-center">
                      {cartItemsCount}
                    </span>
                  ) : null}
                </Link>

                {isLocaleSwitcherEnabled && <LocaleSwitcher />}
              </div>
            ) : (
              <div className="h-8 w-16">{/* Placeholder for SSR */}</div>
            )}
          </div>
        </div>

        {/* Mobile Profile Drawer - Only rendered on client */}
        {isClient && (
          <DrawerRoot
            open={isMenuOpen}
            onOpenChange={setIsMenuOpen}
            direction="bottom"
            modal={true}
          >
            <DrawerContent className="md:hidden max-h-[85vh] rounded-t-xl bg-white overflow-hidden">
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
              <div className="relative w-full min-h-[220px] py-6">
                {/* Background */}
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{
                    backgroundImage: `url('${properPath("/assets/ProfiledropdownBG.png")}')`,
                  }}
                ></div>

                {/* Overlay Content */}
                <div className="relative z-10 flex flex-col items-center justify-center h-full text-center">
                  {/* Avatar */}
                  <div className="mb-3">
                    <DsAvatar ds-size="XXL" ds-variant="text" />
                  </div>

                  {/* Name & ID */}
                  <h2 className="text-lg sm:text-xl font-bold text-[#7C1C3A]">{fullname}</h2>
                  <p className="text-xs sm:text-sm text-gray-600">
                    Customer ID: {profileSummary?.programCustomerId}
                  </p>
                  {profileSummary?.personalInfo?.lastLoginDate != null && (
                    <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                      {t("common", "labels.lastLoggedInLabel")}{" "}
                      {formatLastLoginDate(profileSummary.personalInfo.lastLoginDate)}
                    </p>
                  )}

                  <div className="relative bg-white rounded-full flex p-1.5 w-full max-w-[320px] mt-4 h-[52px]">
                    {/* Sliding background indicator - Only show if both currencies are available */}
                    {ifCustomerCanSeePoints && ifCustomerCanSeeMiles && (
                      <div
                        className="absolute top-1.5 bottom-1.5 rounded-full bg-[#A11450] transition-all duration-300 ease-in-out"
                        style={{
                          width: "calc(50% - 6px)",
                          left: activeCurrency === CurrencyType.Points ? "6px" : "50%",
                        }}
                      />
                    )}
                    {/* If only one currency, show full width background */}
                    {((ifCustomerCanSeePoints && !ifCustomerCanSeeMiles) ||
                      (!ifCustomerCanSeePoints && ifCustomerCanSeeMiles)) && (
                      <div className="absolute top-1.5 bottom-1.5 left-1.5 right-1.5 rounded-full bg-[#A11450]" />
                    )}
                    {ifCustomerCanSeePoints && (
                      <button
                        onClick={() => setActiveCurrency(CurrencyType.Points)}
                        className={`relative z-10 flex-1 px-4 rounded-full text-base font-semibold transition-all duration-300 flex items-center justify-center gap-2.5 ${
                          activeCurrency === CurrencyType.Points
                            ? "text-white"
                            : ifCustomerCanSeeMiles
                              ? "text-[#710840]"
                              : "text-white"
                        }`}
                      >
                        <ActiveCurrencyIcon currency={CurrencyType.Points} size={24} />
                        {isLoadingProfile ? (
                          <span className="inline-block w-12 h-4 bg-white/30 rounded animate-pulse" />
                        ) : (
                          <span>{formatPoints(profileSummary?.pointsInfo?.available)}</span>
                        )}
                      </button>
                    )}

                    {ifCustomerCanSeeMiles && (
                      <button
                        onClick={() => setActiveCurrency(CurrencyType.EDGEMiles)}
                        className={`relative z-10 flex-1 px-4 rounded-full text-base font-semibold transition-all duration-300 flex items-center justify-center gap-2.5 ${
                          activeCurrency === CurrencyType.EDGEMiles
                            ? "text-white"
                            : ifCustomerCanSeePoints
                              ? "text-[#710840]"
                              : "text-white"
                        }`}
                      >
                        <ActiveCurrencyIcon currency={CurrencyType.EDGEMiles} size={24} />
                        {isLoadingProfile ? (
                          <span className="inline-block w-12 h-4 bg-white/30 rounded animate-pulse" />
                        ) : (
                          <span>{formatPoints(profileSummary?.milesInfo?.available)}</span>
                        )}
                      </button>
                    )}
                  </div>

                  {!isLoadingProfile &&
                    (() => {
                      const activeExpiringAmount =
                        activeCurrency === CurrencyType.Points
                          ? profileSummary?.pointsInfo?.expiring || 0
                          : profileSummary?.milesInfo?.expiring || 0;
                      const activeExpiryDate =
                        activeCurrency === CurrencyType.Points
                          ? profileSummary?.pointsInfo?.expiryDate
                          : profileSummary?.milesInfo?.expiryDate;

                      const pointsExpiring = profileSummary?.pointsInfo?.expiring || 0;
                      const pointsExpiryDate = profileSummary?.pointsInfo?.expiryDate;
                      const milesExpiring = profileSummary?.milesInfo?.expiring || 0;
                      const milesExpiryDate = profileSummary?.milesInfo?.expiryDate;

                      const hasAnyExpiry =
                        (pointsExpiring > 0 && !!pointsExpiryDate) ||
                        (milesExpiring > 0 && !!milesExpiryDate);

                      if (!hasAnyExpiry) {
                        return null;
                      }

                      if (!activeExpiringAmount || !activeExpiryDate) {
                        return (
                          <p
                            className="mt-3 text-sm text-center invisible select-none"
                            aria-hidden="true"
                          >
                            Placeholder
                          </p>
                        );
                      }

                      const currencyLabel = t(
                        "common",
                        activeCurrency === CurrencyType.Points
                          ? "currency.points"
                          : "currency.miles"
                      );
                      const labelDisplay =
                        locale === "hi" ? currencyLabel : currencyLabel.toLowerCase();
                      const expiresOnText = t("points-summary", "pointsSummary.expiresOn");
                      const formattedDate = formatOrderDateShort(activeExpiryDate);

                      return (
                        <p className="mt-3 text-sm text-center">
                          <span className="font-bold text-[#282828]">
                            {formatPoints(activeExpiringAmount)} {labelDisplay}
                          </span>{" "}
                          <span className="text-[#6B6B6B]">
                            {locale === "hi"
                              ? `${formattedDate} ${expiresOnText}`
                              : `${expiresOnText} ${formattedDate}`}
                          </span>
                        </p>
                      );
                    })()}
                </div>
              </div>

              {/* Menu List */}
              <div className="divide-y divide-gray-100">
                {[
                  {
                    href: "/order-history",
                    label: t("header", "menu.myOrders"),
                    id: "profile-my-orders-mobile",
                  },
                  {
                    href: "/wishlist",
                    label: t("common", "labels.wishlist"),
                    id: "profile-wishlist-mobile",
                  },
                  {
                    href: "/points-summary",
                    label: t("header", "menu.pointsSummary"),
                    id: "profile-points-summary-mobile",
                  },
                  { href: "/faq", label: t("header", "menu.help"), id: "profile-help-mobile" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    id={item.id}
                    href={item.href}
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors duration-200"
                  >
                    <span className="text-sm sm:text-base text-gray-900 font-medium">
                      {item.label}
                    </span>
                    <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400" />
                  </Link>
                ))}

                {/* Logout - Hidden in InApp mode as auth is handled by the native app */}
                {!isInMobileApp && (
                  <button
                    id="profile-logout-mobile"
                    onClick={() => {
                      setIsMenuOpen(false);
                      // Delay opening the modal to allow the drawer to close properly
                      setTimeout(() => setIsLogoutModalOpen(true), 100);
                    }}
                    className="flex items-center justify-between px-6 py-4 hover:bg-red-50 w-full text-left transition-colors duration-200"
                  >
                    <span className="text-sm sm:text-base text-red-600 font-medium">
                      {t("header", "menu.logout")}
                    </span>
                    <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-red-400" />
                  </button>
                )}
              </div>
            </DrawerContent>
          </DrawerRoot>
        )}

        {/* Global Logout Confirmation Modal */}
        <Dialog open={isLogoutModalOpen} onOpenChange={setIsLogoutModalOpen}>
          <DialogHeader className="flex flex-col items-center">
            <DialogTitle className="text-xl font-bold text-gray-900 mb-2">
              {t("common", "labels.logoutConfirmationTitle")}
            </DialogTitle>
            <DialogDescription className="text-gray-600 text-center mb-8">
              {t("common", "labels.logoutConfirmationMessage")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-4 w-full">
            <Button
              variant="outline"
              className="flex-1 border-gray-200 text-gray-700 hover:bg-gray-50"
              onClick={() => setIsLogoutModalOpen(false)}
            >
              {t("common", "buttons.cancel")}
            </Button>
            <Button
              className="flex-1 bg-[#A11450] text-white hover:bg-[#8B1142]"
              onClick={() => {
                handleLogout();
                setIsLogoutModalOpen(false);
              }}
            >
              {t("common", "buttons.logout")}
            </Button>
          </div>
        </Dialog>
      </header>
    </div>
  );
};

// No separate MobileSearchBar needed, it's integrated in the Header component
export default Header;
