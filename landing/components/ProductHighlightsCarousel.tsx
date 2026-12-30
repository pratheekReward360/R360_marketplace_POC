"use client";

import React, { useMemo } from "react";
import {
  RiTruckLine,
  RiAwardLine,
  RiSwapBoxLine,
  RiBankCardLine,
  RiPaletteLine,
  RiRulerLine,
  RiDatabaseLine,
  RiStarLine,
  RiChat1Line,
} from "@remixicon/react";
import { useContent } from "@/Provider/ContentProvider";

type IconType = React.ComponentType<{ className?: string }>;

interface ProductHighlightsCarouselProps {
  productDetails?: {
    isReturnable?: boolean | null;
    maxReturnDays?: number | null;
    isCODAvailable?: boolean | null;
    qualityAssured?: boolean | null;
    color?: string | null;
    colorHexcode?: string | null;
    colorSwatch?: string | null;
    size?: string | null;
    storage?: string | null;
    rating?: number | string | null;
    review?: number | string | null;
    [key: string]: any;
  };
}

function getFieldValue(obj: any, fieldNames: string[]) {
  if (!obj) return null;
  for (const fieldName of fieldNames) {
    if (obj[fieldName] !== undefined && obj[fieldName] !== null) return obj[fieldName];
  }
  return null;
}

function isValidString(v: any) {
  if (v === null || v === undefined) return false;
  const s = String(v).trim();
  if (!s) return false;
  if (s.toLowerCase() === "nan") return false;
  return true;
}

function normalizeBoolean(v: any): boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") {
    if (v === 1) return true;
    if (v === 0) return false;
    return null;
  }
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (s === "true" || s === "1" || s === "yes" || s === "y") return true;
    if (s === "false" || s === "0" || s === "no" || s === "n") return false;
  }
  return null;
}

export default function ProductHighlightsCarousel({
  productDetails,
}: ProductHighlightsCarouselProps) {
  const { t } = useContent();

  const items = useMemo(() => {
    const pd = productDetails || {};

    // Delivery/Policy highlights (previously in DeliveryInfo benefits)
    const isReturnable = normalizeBoolean(
      getFieldValue(pd, ["isReturnable", "is_returnable", "returnable"])
    );
    const maxReturnDays = Number(getFieldValue(pd, ["maxReturnDays", "max_return_days"]) ?? 0);
    const isCODAvailable = normalizeBoolean(
      getFieldValue(pd, ["isCODAvailable", "is_cod_available", "codAvailable"])
    );
    const qualityAssured = normalizeBoolean(
      getFieldValue(pd, ["qualityAssured", "quality_assured"])
    );

    const highlights: Array<{
      icon: IconType;
      text: string;
      swatch?: string | null;
      isNegative?: boolean;
    }> = [];

    highlights.push({
      icon: RiTruckLine,
      text: t("product", "deliveryInfo.benefits.freeDelivery") || "Free Delivery",
    });

    if (qualityAssured === true) {
      highlights.push({
        icon: RiAwardLine,
        text: t("product", "deliveryInfo.benefits.qualityAssured") || "Quality Assured",
      });
    }

    // IMPORTANT: handle false scenario explicitly (show Non-Returnable) instead of hiding.
    if (isReturnable === true && maxReturnDays > 0) {
      highlights.push({
        icon: RiSwapBoxLine,
        text:
          t("product", "deliveryInfo.benefits.returnable", { days: maxReturnDays }) ||
          `Returnable within ${maxReturnDays} Days`,
      });
    } else if (isReturnable === false) {
      highlights.push({
        icon: RiSwapBoxLine,
        text: t("product", "deliveryInfo.benefits.nonReturnable") || "Non Returnable",
      });
    }

    if (isCODAvailable === true) {
      highlights.push({
        icon: RiBankCardLine,
        text: t("product", "deliveryInfo.benefits.codAvailable") || "COD Available",
      });
    }

    // Attribute highlights (previously in ProductAttributes)
    const color = getFieldValue(pd, ["color", "Color", "colour"]);
    const colorSwatch = getFieldValue(pd, [
      "colorSwatch",
      "color_swatch",
      "colorHexcode",
      "color_hexcode",
    ]);
    const size = getFieldValue(pd, ["size", "Size"]);
    const storage = getFieldValue(pd, ["storage", "Storage"]);
    const rating = getFieldValue(pd, ["rating", "Rating"]);
    const review = getFieldValue(pd, ["review", "Review", "reviews", "Reviews"]);

    if (isValidString(color)) {
      const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
      const swatch =
        typeof colorSwatch === "string" && hexColorRegex.test(colorSwatch.trim())
          ? colorSwatch.trim()
          : null;
      highlights.push({
        icon: RiPaletteLine,
        text: String(color).trim(),
        swatch,
      });
    }

    if (isValidString(size)) {
      highlights.push({ icon: RiRulerLine, text: String(size).trim() });
    }

    if (isValidString(storage)) {
      highlights.push({ icon: RiDatabaseLine, text: String(storage).trim() });
    }

    if (rating !== null && rating !== undefined && rating !== "") {
      const num = typeof rating === "number" ? rating : parseFloat(String(rating));
      if (!Number.isNaN(num)) {
        const ratingText = num.toFixed(1);
        const starsLabel = parseFloat(ratingText) === 1 ? "Star" : "Stars";
        highlights.push({ icon: RiStarLine, text: `${ratingText} ${starsLabel}` });
      } else if (isValidString(rating)) {
        highlights.push({ icon: RiStarLine, text: String(rating).trim() });
      }
    }

    if (review !== null && review !== undefined && review !== "") {
      const num = typeof review === "number" ? review : parseFloat(String(review));
      const reviewsLabel = t("product", "productAttributes.reviews") || "Reviews";
      if (!Number.isNaN(num)) {
        highlights.push({ icon: RiChat1Line, text: `${Math.trunc(num)} ${reviewsLabel}` });
      } else if (isValidString(review)) {
        highlights.push({ icon: RiChat1Line, text: `${String(review).trim()} ${reviewsLabel}` });
      }
    }

    return highlights;
  }, [productDetails, t]);

  if (!items.length) return null;

  return (
    <div className="w-full mt-4 mx-auto md:mx-0">
      <div className="flex flex-wrap items-start gap-6 py-2">
        {items.map((it, idx) => {
          const Icon = it.icon;
          return (
            <div key={idx} className="flex flex-col items-start gap-1.5 w-[80px] flex-shrink-0">
              <span className="relative inline-block">
                <Icon className="w-8 h-8 text-gray-800" />
                {it.isNegative && (
                  <span
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    aria-hidden
                  >
                    <span className="block w-[150%] h-0.5 bg-black rotate-[-45deg]" />
                  </span>
                )}
              </span>
              <div className="flex items-start gap-2 w-full min-w-0">
                {it.swatch ? (
                  <span
                    className="inline-block h-3 w-3 rounded border border-gray-300 flex-shrink-0 mt-0.5"
                    style={{ backgroundColor: it.swatch }}
                    aria-label="Color swatch"
                  />
                ) : null}
                <span className="text-sm font-normal leading-5 text-gray-800 break-words min-w-0">
                  {it.text}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
