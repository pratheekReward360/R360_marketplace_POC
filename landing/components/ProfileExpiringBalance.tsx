"use client";

import { CurrencyType, PointsMilesInfo } from "@/apis/lms/entities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useContent } from "@/Provider/ContentProvider";
import { formatPoints } from "@/lib/utils";
import { formatOrderDateShort } from "@/lib/dateUtils";

interface ProfileExpiringBalanceProps {
  pointsInfo?: Pick<PointsMilesInfo, "expiring" | "expiryDate">;
  milesInfo?: Pick<PointsMilesInfo, "expiring" | "expiryDate">;
  isLoading?: boolean;
  className?: string;
}

const ProfileExpiringBalance = ({
  pointsInfo,
  milesInfo,
  isLoading = false,
  className = "mt-3 text-sm text-center",
}: ProfileExpiringBalanceProps) => {
  const { t, locale } = useContent();
  const { activeCurrency } = useActiveCurrency();

  if (isLoading) {
    return null;
  }

  const activeExpiringAmount =
    activeCurrency === CurrencyType.Points ? pointsInfo?.expiring || 0 : milesInfo?.expiring || 0;
  const activeExpiryDate =
    activeCurrency === CurrencyType.Points ? pointsInfo?.expiryDate : milesInfo?.expiryDate;

  const pointsExpiring = pointsInfo?.expiring || 0;
  const pointsExpiryDate = pointsInfo?.expiryDate;
  const milesExpiring = milesInfo?.expiring || 0;
  const milesExpiryDate = milesInfo?.expiryDate;

  const hasAnyExpiry =
    (pointsExpiring > 0 && !!pointsExpiryDate) || (milesExpiring > 0 && !!milesExpiryDate);

  if (!hasAnyExpiry) {
    return null;
  }

  if (!activeExpiringAmount || !activeExpiryDate) {
    return (
      <p className={`${className} invisible select-none`} aria-hidden="true">
        Placeholder
      </p>
    );
  }

  const currencyLabel = t(
    "common",
    activeCurrency === CurrencyType.Points ? "currency.points" : "currency.miles"
  );
  const labelDisplay = locale === "hi" ? currencyLabel : currencyLabel.toLowerCase();
  const expiresOnText = t("points-summary", "pointsSummary.expiresOn");
  const formattedDate = formatOrderDateShort(activeExpiryDate);

  return (
    <p className={className}>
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
};

export default ProfileExpiringBalance;
