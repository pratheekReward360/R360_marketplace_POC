"use client";

import React from "react";
import { useContent } from "@/Provider/ContentProvider";

interface ProductUnavailableOverlayProps {
  compact?: boolean;
}

export default function ProductUnavailableOverlay(_props: ProductUnavailableOverlayProps) {
  const { t } = useContent();

  return (
    <div
      className="absolute inset-0 z-[5] bg-black/45 pointer-events-none"
      aria-label={t("order-history", "orderInfo.unavailable")}
    />
  );
}
