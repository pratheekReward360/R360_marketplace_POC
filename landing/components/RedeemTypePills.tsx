"use client";

import React from "react";
import { useContent } from "@/Provider/ContentProvider";
import { cn } from "@/lib/utils";

interface RedeemTypePillsProps {
  redeemType?: string | null;
  className?: string;
}

export default function RedeemTypePills({ redeemType, className }: RedeemTypePillsProps) {
  const { t } = useContent();
  if (!redeemType) return null;

  const normalized = redeemType.toLowerCase();
  const showInStore = normalized === "offline" || normalized === "both";
  const showOnline = normalized === "online" || normalized === "both";

  if (!showInStore && !showOnline) return null;

  return (
    <div className={cn("redeem-type-pills", className)}>
      {showInStore && (
        <span className="redeem-type-pill redeem-type-pill--in-store">
          {t("voucher-redemption", "voucherCategoryTabs.inStore")}
        </span>
      )}
      {showOnline && (
        <span className="redeem-type-pill redeem-type-pill--online">
          {t("voucher-redemption", "voucherCategoryTabs.online")}
        </span>
      )}
    </div>
  );
}
