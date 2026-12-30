"use client";

import { ChevronDown } from "lucide-react";
import {
  DropdownMenuRoot,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { CurrencyType } from "@/apis/lms/entities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useContent } from "@/Provider/ContentProvider";
import { formatPoints, shouldShowCurrency } from "@/lib/utils";
import { formatOrderDateShort } from "@/lib/dateUtils";
import { DsSkeleton } from "@am92/react-design-system";

type PointsMilesSelectionProps = {
  availablePoints: number;
  availableMiles: number;
  expiringPoints?: number;
  pointsExpiryDate?: number;
  expiringMiles?: number;
  milesExpiryDate?: number;
  isLoading?: boolean;
};

const PointsMilesSelection = ({
  availablePoints,
  availableMiles,
  expiringPoints = 0,
  pointsExpiryDate,
  expiringMiles = 0,
  milesExpiryDate,
  isLoading = false,
}: PointsMilesSelectionProps) => {
  const { t, locale } = useContent();
  const { activeCurrency, setActiveCurrency, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } =
    useActiveCurrency();

  const currencyInfo = {
    [CurrencyType.Points]: {
      points: availablePoints,
      expiring: expiringPoints,
      expiryDate: pointsExpiryDate,
      label: t("common", "currency.points"),
      amountColorClass: "text-[#A11450]",
    },
    [CurrencyType.EDGEMiles]: {
      points: availableMiles,
      expiring: expiringMiles,
      expiryDate: milesExpiryDate,
      label: t("common", "currency.miles"),
      amountColorClass: "text-[#1E8F8A]",
    },
  };

  const activeInfo = currencyInfo[activeCurrency];

  const availableCurrenciesCount = [ifCustomerCanSeePoints, ifCustomerCanSeeMiles].filter(
    Boolean
  ).length;
  const hasSingleCurrency = availableCurrenciesCount === 1;

  const getExpiryText = (currency: CurrencyType) => {
    const info = currencyInfo[currency];

    if (!info.expiring || !info.expiryDate) {
      return null;
    }

    const formattedAmount = formatPoints(info.expiring);
    const currencyLabel = locale === "hi" ? info.label : info.label.toLowerCase();
    const expiryDate = formatOrderDateShort(info.expiryDate);
    const expiresOnText = t("points-summary", "pointsSummary.expiresOn");

    if (locale === "hi") {
      return (
        <>
          <span className="font-semibold text-[#282828]">{`${formattedAmount} ${currencyLabel}`}</span>
          <span className="text-[#6B6B6B]">{` ${expiryDate} ${expiresOnText}`}</span>
        </>
      );
    }

    return (
      <>
        <span className="font-semibold text-[#282828]">{`${formattedAmount} ${currencyLabel}`}</span>
        <span className="text-[#6B6B6B]">{` ${expiresOnText} ${expiryDate}`}</span>
      </>
    );
  };

  if (hasSingleCurrency) {
    return (
      <div
        className="flex flex-grow items-center gap-2 bg-[#FFF3F8] border border-[#D6A5B9] rounded-full h-12 px-5 cursor-default"
        aria-label={activeInfo.label}
      >
        <ActiveCurrencyIcon className="w-5 h-5" />
        {isLoading ? (
          <DsSkeleton variant="text" animation="wave" sx={{ width: 60, height: 20 }} />
        ) : (
          <span className="font-bold text-[#A11450]">{formatPoints(activeInfo.points)}</span>
        )}
      </div>
    );
  }

  return (
    <DropdownMenuRoot modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="default"
          className="flex flex-grow items-center gap-2 bg-[#FFF3F8] border border-[#D6A5B9] hover:bg-pink-100 rounded-full h-12 px-4"
        >
          <ActiveCurrencyIcon className="w-5 h-5" />
          {isLoading ? (
            <DsSkeleton variant="text" animation="wave" sx={{ width: 60, height: 20 }} />
          ) : (
            <span className="font-bold text-[#A11450]">{formatPoints(activeInfo.points)}</span>
          )}
          <span className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-gray-700">
            <ChevronDown className="h-4 w-4" />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[280px] rounded-[8px] border border-[#E5E5E5] bg-white p-0 shadow-lg z-50 overflow-hidden"
      >
        {Object.keys(CurrencyType)
          .filter((currency) =>
            shouldShowCurrency(currency as any, ifCustomerCanSeePoints, ifCustomerCanSeeMiles)
          )
          .map((currency, index, filteredCurrencies) => {
            const info = currencyInfo[currency as CurrencyType];
            const hasMultipleCurrencies = filteredCurrencies.length > 1;
            const isNotLastItem = index < filteredCurrencies.length - 1;
            const expiryText = getExpiryText(currency as CurrencyType);

            return (
              <div key={currency}>
                <DropdownMenuItem
                  className="flex flex-col items-start gap-2 px-4 py-3.5 cursor-pointer data-[highlighted]:bg-[#F5F5F5] focus:bg-[#F5F5F5] rounded-none"
                  onClick={() => setActiveCurrency(currency as CurrencyType)}
                >
                  <div className="flex items-center gap-2.5">
                    <ActiveCurrencyIcon currency={currency as CurrencyType} size={22} />
                    <span
                      className={`text-[20px] leading-none font-bold tracking-tight ${info.amountColorClass}`}
                    >
                      {formatPoints(info.points)}
                    </span>
                  </div>
                  {expiryText && (
                    <p className="text-[14px] leading-[20px] font-lato">{expiryText}</p>
                  )}
                </DropdownMenuItem>
                {hasMultipleCurrencies && isNotLastItem && (
                  <div className="border-t border-[#EEEEEE]" />
                )}
              </div>
            );
          })}
      </DropdownMenuContent>
    </DropdownMenuRoot>
  );
};

export default PointsMilesSelection;
