"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { CartPointsInfo, CurrencyType } from "@/apis/lms/entities";
import { cn, formatAmount, formatPoints, getCurrencyName } from "@/lib/utils";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import Image from "@/components/ImageWithFallback";
import CircleRays from "@/public/assets/CircleRays.svg";
import { useContent } from "@/Provider/ContentProvider";

interface RedemptionSuccessProps {
  pointsInfo: CartPointsInfo;
  onPayBalance: () => void;
}

const RedemptionSuccess: React.FC<RedemptionSuccessProps> = ({ pointsInfo, onPayBalance }) => {
  const { t } = useContent();
  const pointsRedeemed = pointsInfo.totalUsedPoints;
  const payableAmount = formatAmount(pointsInfo.totalPayableAmountFormatted);

  return (
    <div className="min-w-sm md:w-md flex flex-col gap-4 items-center justify-center p-5 border border-neutral-200 bg-white rounded-lg">
      <div className="relative">
        <Image
          src={CircleRays}
          alt={t("common", "images.circleRays")}
          width={166}
          height={106}
          className="brightness-55"
        />

        <div
          className={cn(
            "rounded-full size-20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 blur",
            pointsInfo.currencyType === CurrencyType.EDGEMiles ? "bg-[#FF84B3]" : "bg-[#F8C65C]"
          )}
        />

        <ActiveCurrencyIcon
          currency={pointsInfo.currencyType}
          size={80}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        />
      </div>

      <div className="text-lg font-bold text-[#894B00]">
        {formatPoints(pointsRedeemed)} {getCurrencyName(pointsInfo.currencyType)}
      </div>

      <div className="text-lg text-[#894B00] font-bold">
        {t("payment", "redemptionSuccess.successfullyRedeemed")}
      </div>

      <div className="text-center text-neutral-600 max-w-sm">
        {t("payment", "redemptionSuccess.completeBalancePayment", { amount: payableAmount })}
      </div>

      <Button onClick={onPayBalance} size="lg" className="w-full sm:w-4/5">
        {t("payment", "redemptionSuccess.payBalance", { amount: payableAmount })}
      </Button>
    </div>
  );
};

export default RedemptionSuccess;
