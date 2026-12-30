"use client";

import React from "react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenuRoot,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { DsAvatar, DsSkeleton } from "@am92/react-design-system";
import { useContent } from "@/Provider/ContentProvider";
import { properPath } from "@/lib/pathUtils";
import { formatPoints } from "@/lib/utils";
import { formatLastLoginDate, formatOrderDateShort } from "@/lib/dateUtils";

type ProfileDropdownProps = {
  userName: string;
  customerId: string;
  lastLoginDate?: number;
  availablePoints: number;
  availableMiles: number;
  expiringPoints?: number;
  pointsExpiryDate?: number;
  expiringMiles?: number;
  milesExpiryDate?: number;
  onLogout: () => void;
  isLoading?: boolean;
};

const ProfileDropdown = ({
  userName,
  customerId,
  lastLoginDate,
  availablePoints,
  availableMiles,
  expiringPoints = 0,
  pointsExpiryDate,
  expiringMiles = 0,
  milesExpiryDate,
  onLogout,
  isLoading = false,
}: ProfileDropdownProps) => {
  const { t, locale } = useContent();
  const { activeCurrency, setActiveCurrency, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } =
    useActiveCurrency();

  const activeExpiringAmount =
    activeCurrency === CurrencyType.Points ? expiringPoints : expiringMiles;
  const activeExpiryDate =
    activeCurrency === CurrencyType.Points ? pointsExpiryDate : milesExpiryDate;
  const activeCurrencyLabel = t(
    "common",
    activeCurrency === CurrencyType.Points ? "currency.points" : "currency.miles"
  );
  const activeCurrencyLabelDisplay =
    locale === "hi" ? activeCurrencyLabel : activeCurrencyLabel.toLowerCase();
  const expiresOnText = t("points-summary", "pointsSummary.expiresOn");

  const hasAnyExpiry =
    (expiringPoints > 0 && !!pointsExpiryDate) || (expiringMiles > 0 && !!milesExpiryDate);

  return (
    <DropdownMenuRoot modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          className="p-1 rounded-full hover:bg-gray-100 border border-gray-200 transition-colors focus:outline-none flex items-center justify-center"
          aria-label={t("common", "labels.userAccount")}
        >
          <DsAvatar ds-size="M" ds-variant="icon" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        collisionPadding={16}
        className="w-80 bg-white border border-gray-100 shadow-lg rounded-xl p-0 overflow-y-auto overscroll-contain max-h-[min(calc(100dvh-2rem),var(--radix-dropdown-menu-content-available-height))]"
        sideOffset={8}
      >
        {/* User Info Section */}
        <div className="flex flex-col items-center py-8 px-6 relative overflow-hidden">
          {/* Background Image */}
          <div className="absolute inset-0 w-full h-full pointer-events-none select-none">
            <div
              className="w-full h-full bg-cover bg-center"
              style={{ backgroundImage: `url("${properPath("/assets/ProfiledropdownBG.png")}")` }}
            ></div>
          </div>

          {/* User Avatar */}
          <div className="mb-4 relative z-10">
            <DsAvatar ds-size="XXL" ds-variant="text" />
          </div>

          {/* User Details */}
          <h3 className="text-xl font-semibold text-gray-900 mb-1 relative z-10 text-center">
            {userName}
          </h3>
          <p
            className={`text-gray-500 text-sm relative z-10 font-medium ${
              lastLoginDate != null ? "mb-1" : "mb-6"
            }`}
          >
            {t("common", "labels.customerIdLabel")} {customerId}
          </p>
          {lastLoginDate != null && (
            <p className="text-gray-500 text-sm mb-6 relative z-10 font-medium">
              {t("common", "labels.lastLoggedInLabel")} {formatLastLoginDate(lastLoginDate)}
            </p>
          )}

          <div className="relative z-10 bg-white/95 backdrop-blur rounded-full flex shadow-lg p-1 w-full max-w-[280px]">
            {/* Sliding background indicator - Only show if both currencies are available */}
            {ifCustomerCanSeePoints && ifCustomerCanSeeMiles && (
              <div
                className="absolute top-1 bottom-1 rounded-full bg-[#A11450] shadow-md transition-all duration-300 ease-in-out"
                style={{
                  width: "calc(50% - 4px)",
                  left: activeCurrency === CurrencyType.Points ? "4px" : "50%",
                }}
              />
            )}
            {/* If only one currency, show full width background */}
            {((ifCustomerCanSeePoints && !ifCustomerCanSeeMiles) ||
              (!ifCustomerCanSeePoints && ifCustomerCanSeeMiles)) && (
              <div className="absolute top-1 bottom-1 left-1 right-1 rounded-full bg-[#A11450] shadow-md" />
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
                {isLoading ? (
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: 50, height: 16, bgcolor: "rgba(255,255,255,0.3)" }}
                  />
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
                {isLoading ? (
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: 50, height: 16, bgcolor: "rgba(255,255,255,0.3)" }}
                  />
                ) : (
                  <span>{formatPoints(availableMiles)}</span>
                )}
              </button>
            )}
          </div>

          {!isLoading && hasAnyExpiry && (
            <p
              className={`relative z-10 mt-3 text-sm text-center ${
                !activeExpiringAmount || !activeExpiryDate ? "invisible select-none" : ""
              }`}
              aria-hidden={!activeExpiringAmount || !activeExpiryDate ? "true" : undefined}
            >
              {activeExpiringAmount > 0 && activeExpiryDate ? (
                <>
                  <span className="font-bold text-[#282828]">
                    {formatPoints(activeExpiringAmount)} {activeCurrencyLabelDisplay}
                  </span>{" "}
                  <span className="text-[#6B6B6B]">
                    {locale === "hi"
                      ? `${formatOrderDateShort(activeExpiryDate)} ${expiresOnText}`
                      : `${expiresOnText} ${formatOrderDateShort(activeExpiryDate)}`}
                  </span>
                </>
              ) : (
                "Placeholder"
              )}
            </p>
          )}
        </div>

        {/* Navigation Menu Items */}
        <div className="py-2 pb-4">
          {[
            {
              href: "/order-history",
              label: t("common", "labels.orders"),
              id: "profile-my-orders",
            },
            { href: "/wishlist", label: t("common", "labels.wishlist"), id: "profile-wishlist" },
            {
              href: "/points-summary",
              label: t("common", "labels.pointsSummary"),
              id: "profile-points-summary",
            },
            { href: "/faq", label: t("common", "labels.help"), id: "profile-help" },
          ].map(({ href, label, id }, index) => (
            <React.Fragment key={href}>
              <DropdownMenuItem asChild className="p-0 focus:bg-gray-50">
                <Link
                  id={id}
                  href={href}
                  className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 w-full transition-colors group"
                >
                  <span className="text-gray-900 font-medium text-base">{label}</span>
                  <ChevronRight
                    size={18}
                    className="text-gray-400 group-hover:text-gray-600 transition-colors"
                  />
                </Link>
              </DropdownMenuItem>
              {/* Subtle separator except for last item */}
              {index < 3 && <div className="border-b border-gray-100"></div>}
            </React.Fragment>
          ))}

          {/* Logout Section with separator */}
          <div className="border-b border-gray-200 my-2"></div>

          <DropdownMenuItem asChild className="p-0 focus:bg-gray-50">
            <button
              id="profile-logout"
              onClick={onLogout}
              className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 w-full text-left transition-colors group"
            >
              <span className="text-gray-900 font-medium text-base">
                {t("common", "buttons.logout")}
              </span>
              <ChevronRight
                size={18}
                className="text-gray-400 group-hover:text-gray-600 transition-colors"
              />
            </button>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenuRoot>
  );
};

export default ProfileDropdown;
