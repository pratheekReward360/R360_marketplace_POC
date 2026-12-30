"use client";

import React from "react";
import { Slider } from "@/components/ui/slider";
import { formatPoints } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";

interface PointsRedemptionSliderProps {
  maxPoints: number;
  redeemPoints: number;
  setRedeemPoints: (points: number) => void;
  minPoints?: number;
}

const PointsRedemptionSlider: React.FC<PointsRedemptionSliderProps> = ({
  maxPoints,
  redeemPoints,
  setRedeemPoints,
  minPoints = 300,
}) => {
  const { t } = useContent();

  const handleSliderChange = (values: number[]) => {
    setRedeemPoints(values[0]);
  };

  return (
    <div className="w-full">
      <div className="mb-2 flex justify-between text-[12px] font-normal leading-[18px] tracking-[0.32px] text-[#6E6E6E] md:text-[12px]">
        <span id="payment-slider-min">
          {t("payment", "redeemPoints.min")} {formatPoints(minPoints)}
        </span>
        <span id="payment-slider-max">
          {t("payment", "redeemPoints.max")} {formatPoints(maxPoints)}
        </span>
      </div>

      <Slider
        id="payment-points-slider"
        value={[redeemPoints]}
        min={minPoints}
        max={maxPoints}
        step={1}
        onValueChange={handleSliderChange}
        classNames={{
          root: "",
          track: "bg-[#E2E2E2] h-1 rounded-full",
          range: "bg-[#404040] h-1 rounded-full",
          thumb: "size-[18px] bg-[#404040] shadow-md",
        }}
      />
    </div>
  );
};

export default PointsRedemptionSlider;
