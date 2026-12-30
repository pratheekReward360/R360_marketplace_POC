"use client";

import React from "react";
import { useContent } from "@/Provider/ContentProvider";
import { ProductType } from "@/common/cmsEntities/productEntities";

interface PdpPurchaseStatusMessageProps {
  isUnavailable: boolean;
  isOutOfStock: boolean;
  productType?: ProductType;
}

export default function PdpPurchaseStatusMessage({
  isUnavailable,
  isOutOfStock,
  productType = ProductType.physical,
}: PdpPurchaseStatusMessageProps) {
  const { t } = useContent();

  if (isUnavailable) {
    const messageKey =
      productType === ProductType.digital_voucher
        ? "messages.voucherNoLongerAvailable"
        : "messages.productNoLongerAvailable";

    return (
      <p className="text-red-600 text-base md:text-lg font-medium">{t("common", messageKey)}</p>
    );
  }

  if (isOutOfStock) {
    return (
      <p className="text-red-600 text-base md:text-lg font-medium">
        {t("product", "productCard.outOfStock")}
      </p>
    );
  }

  return null;
}
