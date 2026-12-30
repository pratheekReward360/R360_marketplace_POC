"use client";

import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { Button } from "@/components/ui/button";
import { cn, formatPoints, getCurrencyName, shouldShowCurrency } from "@/lib/utils";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useContent } from "@/Provider/ContentProvider";
import { formatOrderDateShort } from "@/lib/dateUtils";
import { useSyncProfileCurrency } from "@/hooks/useSyncProfileCurrency";
import { DsSkeleton } from "@am92/react-design-system";

function PointsSummary() {
  const { t } = useContent();
  const { activeCurrency, setActiveCurrency, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } =
    useActiveCurrency();
  const { data: profileSummary, isLoading: isLoadingProfile } = useGetProfileSummary();

  // Sync profile currency data with context
  useSyncProfileCurrency(profileSummary);

  const pointsInfo =
    activeCurrency === CurrencyType.Points ? profileSummary?.pointsInfo : profileSummary?.milesInfo;

  const currentBalance = pointsInfo?.available || 0;
  const expiringPoints = pointsInfo?.expiring || 0;
  const expiryDate = pointsInfo?.expiryDate;

  const tabItems = [CurrencyType.Points, CurrencyType.EDGEMiles];

  // Only show toggle if user can see both currencies
  const showToggle = ifCustomerCanSeePoints && ifCustomerCanSeeMiles;

  return (
    <div>
      {showToggle && (
        <div className="flex justify-center mb-6 md:mb-8">
          <div className="rounded-full border border-[#E0E0E0] bg-white p-1 w-full max-w-[280px] md:max-w-xs md:border-0 md:bg-[#FFF6FB] md:shadow-md md:p-1.5">
            <div className="relative grid grid-cols-2 rounded-full overflow-hidden">
              <span
                className={cn(
                  "absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary md:shadow-lg transition-transform duration-300 ease-out",
                  activeCurrency === CurrencyType.Points ? "translate-x-0" : "translate-x-full"
                )}
                aria-hidden="true"
              />
              {tabItems.map((item) => {
                if (!shouldShowCurrency(item, ifCustomerCanSeePoints, ifCustomerCanSeeMiles)) {
                  return null;
                }

                return (
                  <Button
                    key={item}
                    variant="ghost"
                    className={cn(
                      "relative z-10 rounded-full text-sm font-bold h-9 md:h-10",
                      activeCurrency === item
                        ? "text-white hover:bg-transparent"
                        : "text-[#404040] hover:bg-transparent md:text-primary md:hover:bg-gray-50"
                    )}
                    onClick={() => setActiveCurrency(item)}
                  >
                    {getCurrencyName(item)?.toUpperCase()}
                  </Button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="text-center mb-2">
        {/* CURRENT BALANCE label — bordered on mobile, plain text on desktop */}
        <div className="flex justify-center mb-3">
          <div className="px-6 py-1.5 w-full md:px-0 md:py-0">
            <p className="text-center font-lato font-normal text-[#6E6E6E] text-[12px] leading-[18px] tracking-[0.32px] md:text-[14px] md:leading-[20px] md:tracking-[0.24px]">
              {t("points-summary", "pointsSummary.currentBalance")}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 mb-3">
          <ActiveCurrencyIcon currency={activeCurrency} size={32} />
          {isLoadingProfile ? (
            <DsSkeleton variant="text" animation="wave" sx={{ width: 120, height: 48 }} />
          ) : (
            <span className="text-center font-lato font-bold text-[#282828] text-[32px] leading-[42px] tracking-[0px] md:text-[40px] md:leading-[44px] md:tracking-[0px]">
              {formatPoints(currentBalance)}
            </span>
          )}
        </div>

        {expiringPoints > 0 && expiryDate && (
          <>
            <p className="md:hidden text-center font-lato text-sm leading-5 text-[#6E6E6E] mt-1">
              <span className="font-bold text-[#282828]">
                {formatPoints(expiringPoints)}{" "}
                {getCurrencyName(activeCurrency)?.toLowerCase() || "points"}
              </span>{" "}
              {t("points-summary", "pointsSummary.expiresOnSuffix", {
                date: formatOrderDateShort(expiryDate),
              })}
            </p>
            <div
              className="hidden md:flex items-center justify-center gap-2 mx-auto mt-2 w-[305px] max-w-full"
              style={{
                minHeight: 40,
                padding: "8px 16px",
                borderRadius: 4,
                background: "var(--sz-colour-neutral-neutral-5, #F9F6EB)",
              }}
            >
              <span
                className="font-lato text-center"
                style={{
                  fontFamily: "Lato",
                  fontWeight: 400,
                  fontSize: 16,
                  lineHeight: "24px",
                  letterSpacing: "0.16px",
                  color: "var(--sz-colour-typography-primary, #282828)",
                }}
              >
                {t("points-summary", "pointsSummary.willExpireOn", {
                  amount: formatPoints(expiringPoints),
                  currency: getCurrencyName(activeCurrency)?.toLowerCase() || "points",
                  date: formatOrderDateShort(expiryDate),
                })}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default PointsSummary;
