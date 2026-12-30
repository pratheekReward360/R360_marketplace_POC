"use client";

import React from "react";
import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { Typography } from "@/components/typography";
import LandingPageCarousel from "../../components/landingPageCarousel";
import { useGetLandingPageData } from "@/apis/cms/cmsApis";
import type { SimplifiedCuratedProduct } from "@/common/cmsEntities/landingPageEntities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { getCurrencyIconPath } from "@/lib/currencyIcons";
import { formatPoints } from "@/lib/utils";
import { getTrendingProductsCarousel } from "@/lib/trendingProducts";

function ProductCard({
  product,
  backgroundColor,
}: {
  product: SimplifiedCuratedProduct;
  backgroundColor?: string;
}) {
  const { activeCurrency } = useActiveCurrency();
  const productImageSrc = product.imageUrl ?? undefined;

  const lmsProductCurrency = product.lmsProductInfo?.productCurrencies?.[activeCurrency];

  const numericValue = lmsProductCurrency?.productCurrencyValue;
  const displayValue = typeof numericValue === "number" ? formatPoints(numericValue) : undefined;

  const iconSrc = getCurrencyIconPath(activeCurrency);

  // For navigation, we need uuid, category, and slug
  // The productId field in the CMS should correspond to the uuid used in the PDP route
  const uuid = product.productId || product.id.toString();
  const category = "trending-products";
  const slug = product.slug || "details";

  // Create navigation link with fallback routes
  let productUrl = "#";
  if (uuid && category) {
    productUrl = `/store/${category}/${uuid}/${slug}`;
  } else if (uuid) {
    // Fallback: try using generic store route or product type
    productUrl = `/store/products/${uuid}/${slug}`;
  }

  const CardContent = (
    <div className="group flex flex-shrink-0 flex-col min-w-0 w-[calc(50vw-32px)] sm:w-auto cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 transition-transform">
      <div
        className="relative overflow-hidden w-full aspect-square pb-3 bg-[#F9F9F9]"
        style={
          backgroundColor
            ? {
                backgroundColor,
              }
            : undefined
        }
      >
        <div className="flex items-center justify-center h-full">
          {productImageSrc ? (
            <div className="relative w-3/4 h-3/4">
              <Image
                src={productImageSrc}
                alt={product.name}
                fill
                priority={false}
                className="object-contain mix-blend-multiply transition-transform duration-300 ease-in-out group-hover:scale-110"
                sizes="(max-width: 768px) 50vw, 25vw"
              />
            </div>
          ) : (
            <div className="flex items-center justify-center w-full h-full text-xs text-neutral-500">
              Image unavailable
            </div>
          )}
        </div>
      </div>

      <div className="space-y-1 pt-3">
        {product.brand ? (
          <Typography
            size="xs"
            weight="medium"
            color="neutral-400"
            className="line-clamp-1 truncate uppercase md:text-sm"
            title={product.brand}
          >
            {product.brand}
          </Typography>
        ) : null}
        <Typography
          size="sm"
          weight="normal"
          className="line-clamp-1 truncate"
          title={product.name}
        >
          {product.name}
        </Typography>
        {displayValue ? (
          <div className="flex items-center gap-1 mt-1">
            {iconSrc ? (
              <Image
                src={iconSrc}
                alt={activeCurrency === CurrencyType.Points ? "Points" : "Miles"}
                className="w-3 h-3 md:w-5 md:h-5"
                width={20}
                height={20}
              />
            ) : null}
            <Typography size="xs" weight="bold" color="black" className="md:text-lg">
              {displayValue}
            </Typography>
          </div>
        ) : null}
      </div>
    </div>
  );

  // If we have a valid product URL, wrap in Link, otherwise just return the content
  return uuid ? (
    <Link href={productUrl} className="block" prefetch={false}>
      {CardContent}
    </Link>
  ) : (
    CardContent
  );
}

const TrendingProducts = () => {
  const { t } = useContent();
  const { data: landingPageData, isLoading } = useGetLandingPageData();

  const curatedCarousel = React.useMemo(
    () => getTrendingProductsCarousel(landingPageData?.curatedCarousels),
    [landingPageData]
  );

  const products = curatedCarousel?.products || [];
  const backgroundColor = curatedCarousel?.bgColour || "#F9F9F9";
  const carouselTitle =
    curatedCarousel?.header || t("landing-page", "trendingProducts.fallbackTitle");
  const ctaText = curatedCarousel?.buttonName || t("landing-page", "trendingProducts.fallbackCta");
  const buttonLink = curatedCarousel?.buttonLink;

  const isLoadingData = isLoading && !landingPageData;
  const hasData = products.length > 0;

  if (!hasData && !isLoadingData) {
    return null;
  }

  return (
    <LandingPageCarousel
      title={carouselTitle}
      ctaText={ctaText}
      buttonLink={buttonLink ?? undefined}
      isLoading={isLoadingData}
    >
      {isLoadingData
        ? Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="group flex flex-shrink-0 flex-col min-w-0 w-[calc(50vw-32px)] sm:w-auto"
            >
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: { xs: "150px", sm: "180px", md: "200px" },
                  borderRadius: "8px",
                }}
              />
              <div className="space-y-1 pt-3">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "60%",
                    height: "16px",
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "80%",
                    height: "16px",
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "50%",
                    height: "20px",
                    mt: 1,
                  }}
                />
              </div>
            </div>
          ))
        : products.map((product) => (
            <div key={`${product.id}-${product.sku ?? product.slug ?? product.name}`}>
              <ProductCard product={product} backgroundColor={backgroundColor} />
            </div>
          ))}
    </LandingPageCarousel>
  );
};

export default TrendingProducts;
