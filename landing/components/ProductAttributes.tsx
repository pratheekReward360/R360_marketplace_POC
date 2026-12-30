"use client";

import React, { ReactElement } from "react";
import {
  RiPaletteLine,
  RiRulerLine,
  RiDatabaseLine,
  RiStarFill,
  RiChat1Line,
} from "@remixicon/react";
import { useContent } from "@/Provider/ContentProvider";

interface ProductAttributesProps {
  productDetails?: {
    color?: string | null;
    colorHexcode?: string | null;
    colorSwatch?: string | null;
    size?: string | null;
    storage?: string | null;
    rating?: number | string | null;
    review?: string | null;
    [key: string]: any;
  };
}

function ProductAttributes({ productDetails }: ProductAttributesProps): ReactElement {
  const { t } = useContent();

  // Helper function to get field value, checking multiple possible field names
  const getFieldValue = (fieldNames: string[]): any => {
    if (!productDetails) return null;
    for (const fieldName of fieldNames) {
      if (productDetails[fieldName] !== undefined && productDetails[fieldName] !== null) {
        return productDetails[fieldName];
      }
    }
    return null;
  };

  // Extract product attributes
  const color = getFieldValue(["color", "Color", "colour"]);
  const colorSwatch = getFieldValue([
    "colorSwatch",
    "color_swatch",
    "colorHexcode",
    "color_hexcode",
  ]);
  const size = getFieldValue(["size", "Size"]);
  const storage = getFieldValue(["storage", "Storage"]);
  const rating = getFieldValue(["rating", "Rating"]);
  const review = getFieldValue(["review", "Review", "reviews", "Reviews"]);

  // Format color value
  const formatColor = (value: any): string => {
    if (!value) return "";
    const stringValue = String(value).trim();
    const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    return hexColorRegex.test(stringValue) ? stringValue : stringValue;
  };

  // Format rating value
  const formatRating = (value: any): string | null => {
    if (value === null || value === undefined || value === "") return null;
    const numValue = typeof value === "number" ? value : parseFloat(String(value));
    if (!isNaN(numValue) && numValue >= 0) {
      return numValue.toFixed(1);
    }
    return String(value);
  };

  // Format simple string values (size, storage)
  const formatSimpleValue = (value: any): string | null => {
    if (value === null || value === undefined || value === "") return null;
    const stringValue = String(value).trim();
    if (stringValue.toLowerCase() === "nan") return null;
    return stringValue;
  };

  // Build attributes array
  const attributes: Array<{
    icon: React.ComponentType<{ className?: string }>;
    text: string;
    value: string | React.ReactNode;
  }> = [];

  // Color
  const colorValue = formatColor(color);
  if (colorValue) {
    const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    const isHexColor = hexColorRegex.test(colorValue);
    const swatchValue =
      !isHexColor && typeof colorSwatch === "string" && hexColorRegex.test(colorSwatch.trim())
        ? colorSwatch.trim()
        : isHexColor
          ? colorValue
          : null;

    attributes.push({
      icon: RiPaletteLine,
      text: t("product", "productAttributes.color") || "Color",
      value: swatchValue ? (
        <div className="flex items-center gap-2">
          <div
            className="w-4 h-4 rounded border border-gray-300"
            style={{ backgroundColor: swatchValue }}
            aria-label={`Color: ${colorValue}`}
          />
          <span>{colorValue}</span>
        </div>
      ) : (
        colorValue
      ),
    });
  }

  // Size
  const sizeValue = formatSimpleValue(size);
  if (sizeValue) {
    attributes.push({
      icon: RiRulerLine,
      text: t("product", "productAttributes.size") || "Size",
      value: sizeValue,
    });
  }

  // Storage
  const storageValue = formatSimpleValue(storage);
  if (storageValue) {
    attributes.push({
      icon: RiDatabaseLine,
      text: t("product", "productAttributes.storage") || "Storage",
      value: storageValue,
    });
  }

  // Rating
  const ratingValue = formatRating(rating);
  if (ratingValue) {
    const numRating = parseFloat(ratingValue);
    const stars = Math.round(numRating);
    attributes.push({
      icon: RiStarFill,
      text: t("product", "productAttributes.rating") || "Rating",
      value: (
        <div className="flex items-center gap-1">
          <span className="text-yellow-400">{ratingValue}</span>
          <div className="flex items-center">
            {Array.from({ length: 5 }).map((_, index) => (
              <span
                key={index}
                className={`text-xs ${index < stars ? "text-yellow-400" : "text-gray-300"}`}
              >
                ★
              </span>
            ))}
          </div>
        </div>
      ),
    });
  }

  // Review
  if (review) {
    const reviewString = String(review).trim();
    if (reviewString.toLowerCase() !== "nan") {
      const reviewNum = parseFloat(reviewString);
      const reviewText = !isNaN(reviewNum)
        ? `${reviewNum} ${t("product", "productAttributes.reviews") || "Reviews"}`
        : reviewString;
      attributes.push({
        icon: RiChat1Line,
        text: t("product", "productAttributes.reviews") || "Reviews",
        value: reviewText,
      });
    }
  }

  // Don't render if no attributes
  if (attributes.length === 0) {
    return <></>;
  }

  return (
    <div className="w-full flex mt-4 md:justify-start max-w-[400px] mx-auto md:mx-0">
      <div className="flex text-center justify-evenly w-full pt-4">
        {attributes.map((attribute, index) => {
          const IconComponent = attribute.icon;
          return (
            <div key={index} className="flex flex-col items-center gap-1.5 w-min">
              <IconComponent className="w-8 h-8" />
              <span className="text-sm font-normal leading-5 text-center max-w-[100px] text-gray-800">
                {attribute.value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ProductAttributes;
