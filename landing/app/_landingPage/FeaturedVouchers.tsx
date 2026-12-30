"use client";

import React from "react";
import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import LandingPageCarousel from "../../components/landingPageCarousel";
import { useGetLandingPageData } from "@/apis/cms/cmsApis";
import type { SimplifiedCuratedProduct } from "@/common/cmsEntities/landingPageEntities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { getCurrencyIconPath } from "@/lib/currencyIcons";
import { Typography } from "@/components/typography";
import { formatPoints } from "@/lib/utils";
import { getFeaturedVouchersCarousel } from "@/lib/trendingProducts";

function VoucherCard({
  product,
  backgroundImage,
}: {
  product: SimplifiedCuratedProduct;
  backgroundImage?: string;
}) {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const lmsProductCurrency = product.lmsProductInfo?.productCurrencies?.[activeCurrency];

  const numericValue = lmsProductCurrency?.productCurrencyValue;
  const displayValue = typeof numericValue === "number" ? formatPoints(numericValue) : undefined;

  const iconSrc = getCurrencyIconPath(activeCurrency);
  const iconAlt = activeCurrency === CurrencyType.EDGEMiles ? "Miles" : "Points";
  const productImageSrc = product.imageUrl ?? undefined;
  const title = product.brand || product.name;
  const redeemType = product.redeemType ?? "both";
  const redeemLabel =
    redeemType === "online"
      ? t("voucher-redemption", "voucherCategoryTabs.online")
      : redeemType === "offline"
        ? t("voucher-redemption", "voucherCategoryTabs.inStore")
        : t("voucher-redemption", "voucherCategoryTabs.inStoreOnline");

  const uuid = product.productId || product.id.toString();
  const slug = product.slug || "";
  const productUrl = uuid && slug ? `/vouchers/${uuid}/${slug}` : undefined;

  const CardContent = (
    <div className="flex-shrink-0 w-[calc(50vw-32px)] sm:w-auto flex flex-col items-start min-w-0 group">
      <div
        className="w-full aspect-square flex items-center justify-center rounded-md p-1 bg-[#F5F5F5] cursor-pointer"
        style={
          backgroundImage
            ? {
                backgroundImage: `url(${backgroundImage})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      >
        <div className="w-full h-full flex items-center justify-center rounded-md bg-white transition-all duration-300">
          {productImageSrc ? (
            <Image
              src={productImageSrc}
              alt={title}
              width={320}
              height={200}
              className="max-w-[80%] max-h-[80%] object-contain transition-transform duration-300 ease-in-out group-hover:scale-105"
            />
          ) : (
            <span className="text-xs text-neutral-500">
              {t("landing-page", "featuredVouchers.imageUnavailable")}
            </span>
          )}
        </div>
      </div>

      <Typography
        size="sm"
        weight="medium"
        color="black"
        className="mt-2 md:text-base max-w-full truncate"
        title={title}
      >
        {title}
      </Typography>
      <Typography
        size="xs"
        weight="normal"
        className="text-gray-600 md:text-sm max-w-full truncate"
        title={redeemLabel}
      >
        {redeemLabel}
      </Typography>
      {displayValue ? (
        <div className="flex items-center gap-1 mt-1">
          {iconSrc ? (
            <Image
              src={iconSrc}
              alt={iconAlt}
              width={20}
              height={20}
              className="w-3 h-3 md:w-5 md:h-5"
            />
          ) : null}
          <Typography as="span" size="xs" weight="semibold" className="text-gray-800 md:text-base">
            {displayValue}{" "}
            <Typography as="span" size="xs" weight="normal" className="text-[#737373]">
              {t("landing-page", "featuredVouchers.onwards")}
            </Typography>
          </Typography>
        </div>
      ) : null}
    </div>
  );

  if (!productUrl) {
    return CardContent;
  }

  return (
    <Link href={productUrl} className="block" prefetch={false}>
      {CardContent}
    </Link>
  );
}

const FeaturedVouchers = () => {
  const { data: landingPageData, isLoading } = useGetLandingPageData();

  const curatedCarousel = React.useMemo(() => {
    return getFeaturedVouchersCarousel(landingPageData?.curatedCarousels);
  }, [landingPageData]);

  const { t } = useContent();
  const vouchers = curatedCarousel?.products || [];
  const backgroundImage = curatedCarousel?.bgImageUrl;
  const title = curatedCarousel?.header || t("landing-page", "featuredVouchers.fallbackTitle");
  const ctaText = curatedCarousel?.buttonName || t("landing-page", "featuredVouchers.fallbackCta");
  const buttonLink = curatedCarousel?.buttonLink;

  const isLoadingData = isLoading && !landingPageData;
  const hasData = vouchers.length > 0;

  if (!hasData && !isLoadingData) {
    return null;
  }

  return (
    <LandingPageCarousel
      title={title}
      ctaText={ctaText}
      buttonLink={buttonLink ?? undefined}
      isLoading={isLoadingData}
    >
      {isLoadingData
        ? Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex-shrink-0 w-[calc(50vw-32px)] sm:w-auto flex flex-col items-start min-w-0"
            >
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: { xs: "150px", sm: "204px" },
                  borderRadius: "8px",
                }}
              />
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "80%",
                  height: "20px",
                  mt: 2,
                }}
              />
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "60%",
                  height: "16px",
                  mt: 1,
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
          ))
        : vouchers.map((voucher) => (
            <VoucherCard
              key={`${voucher.id}-${voucher.productId ?? voucher.slug ?? voucher.name}`}
              product={voucher}
              backgroundImage={backgroundImage}
            />
          ))}
    </LandingPageCarousel>
  );
};

export default FeaturedVouchers;
