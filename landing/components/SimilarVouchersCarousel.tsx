"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { useCallback, useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import { Product, ProductDetails, ProductType } from "@/common/cmsEntities/productEntities";
import { useContent } from "@/Provider/ContentProvider";
import { cn, formatPoints } from "@/lib/utils";
import { CurrencyType } from "@/apis/lms/entities";
import { getCurrencyIconPath } from "@/lib/currencyIcons";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { DsSkeleton } from "@am92/react-design-system";
import { Button } from "@/components/ui/button";
import { unwrapEntity, unwrapRelation } from "@/lib/cms/strapiAdapter";

interface SimilarVouchersCarouselProps {
  product: ProductDetails;
}

export default function SimilarVouchersCarousel({ product }: SimilarVouchersCarouselProps) {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  const categorySlug = unwrapRelation(product.categories)
    .map((category: any) => unwrapEntity<any>(category).slug)
    .find((slug: string | undefined) => slug?.toLowerCase() !== "instant-vouchers");

  const { data, isLoading, isFetching } = useGetAllProducts({
    page: 1,
    perPage: 100,
    productType: ProductType.digital_voucher,
    categorySlug: categorySlug,
  });

  const similarVouchers = useMemo(() => {
    const allVouchers = data?.data || [];
    const filteredVouchers = allVouchers
      .filter(
        (voucher) =>
          voucher.productId !== product.productId &&
          voucher.lmsProductInfo &&
          typeof voucher.lmsProductInfo === "object" &&
          Object.keys(voucher.lmsProductInfo).length > 0 &&
          voucher.lmsProductInfo.isInStock === true
      )
      .sort((a, b) => {
        const aInStock = a.lmsProductInfo?.isInStock ?? true;
        const bInStock = b.lmsProductInfo?.isInStock ?? true;
        if (aInStock === bInStock) return 0;
        return aInStock ? -1 : 1; // in-stock first
      });

    // Helper to get raw numeric value for sorting/finding lowest price
    const getProductValue = (p: Product): number => {
      const lmsProductCurrency = p.lmsProductInfo?.productCurrencies?.[activeCurrency];

      const v = lmsProductCurrency?.productCurrencyValue;
      return typeof v === "number" && !isNaN(v) ? v : Infinity;
    };

    // Group items by brand
    const productsByBrand = filteredVouchers.reduce<Map<string, Product[]>>((acc, voucher) => {
      const brand = voucher.brand?.trim() || "Other";
      const list = acc.get(brand) ?? [];
      list.push(voucher);
      acc.set(brand, list);
      return acc;
    }, new Map());

    // Keep one per brand with the lowest price content
    return Array.from(productsByBrand.entries()).map(([, products]) => {
      const representativeProduct = products.reduce((lowest, curr) =>
        getProductValue(curr) < getProductValue(lowest) ? curr : lowest
      );
      return {
        ...representativeProduct,
        brandProductCount: products.length,
      };
    });
  }, [data?.data, product.productId, activeCurrency]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAmount = 200;
  const scrollLeft = useCallback(() => {
    scrollRef.current?.scrollBy({ left: -scrollAmount, behavior: "smooth" });
  }, []);
  const scrollRight = useCallback(() => {
    scrollRef.current?.scrollBy({ left: scrollAmount, behavior: "smooth" });
  }, []);

  const isLoadingData = isLoading || isFetching;

  if (isLoadingData) {
    return (
      <div className="w-full relative mt-8">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between mb-4">
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{
              width: { xs: "200px", md: "300px" },
              height: { xs: "28px", md: "36px" },
            }}
          />
          <DsSkeleton
            variant="rectangular"
            animation="wave"
            sx={{
              width: "120px",
              height: "40px",
              borderRadius: "8px",
            }}
          />
        </div>

        {/* Vouchers Skeleton */}
        <div className="flex gap-12 overflow-x-auto hide-scrollbar snap-x snap-mandatory pb-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="snap-start shrink-0 flex flex-col">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "160px",
                  height: "160px",
                  borderRadius: "8px",
                }}
              />
              <div className="flex flex-col gap-2 mt-2">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "140px",
                    height: "16px",
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "100px",
                    height: "14px",
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "80px",
                    height: "16px",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (similarVouchers.length === 0) {
    return null;
  }

  return (
    <div className="w-full relative mt-16 md:mt-24 px-5 md:px-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3
          className="text-2xl md:text-3xl font-semibold leading-9 tracking-normal"
          style={{
            fontFamily: "Lato, sans-serif",
            color: "#000000",
          }}
        >
          {t("landing-page", "similarProducts.title")}
        </h3>

        <Link
          href={
            categorySlug ? `/vouchers?category=${encodeURIComponent(categorySlug)}` : "/vouchers"
          }
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[#F9F9F9] text-[#97144D] text-sm font-medium leading-4 border border-gray-100 rounded-lg hover:underline"
        >
          {t("landing-page", "similarProducts.viewAll")}
        </Link>
      </div>

      {/* Carousel with arrows */}
      <div className="relative group">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            "absolute left-0 top-20 -translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-gray-200 bg-white shadow-md",
            "hover:bg-gray-50 hover:border-gray-300 transition-colors",
            "flex items-center justify-center"
          )}
          onClick={scrollLeft}
          aria-label="Previous vouchers"
        >
          <ChevronLeft className="h-5 w-5 text-gray-700" strokeWidth={1.5} />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            "absolute right-0 top-20 translate-x-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-gray-200 bg-white shadow-md",
            "hover:bg-gray-50 hover:border-gray-300 transition-colors",
            "flex items-center justify-center"
          )}
          onClick={scrollRight}
          aria-label="Next vouchers"
        >
          <ChevronRight className="h-5 w-5 text-gray-700" strokeWidth={1.5} />
        </Button>

        {/* Horizontal Scrollable List */}
        <div
          ref={scrollRef}
          className="
          flex gap-12 overflow-x-auto hide-scrollbar
          snap-x snap-mandatory"
        >
          {similarVouchers.map((voucher) => {
            const { productId, uuid, slug, name, image, lmsProductInfo, brand, redeemType } =
              voucher;
            const brandProductCount = (voucher as any).brandProductCount || 1;
            const hasMultipleOptions = brandProductCount > 1;

            const { mrp, productCurrencies } = lmsProductInfo || {};
            const isOutOfStock = lmsProductInfo && !lmsProductInfo.isInStock;

            const numericValue = productCurrencies?.[activeCurrency]?.productCurrencyValue;

            const formattedNum =
              typeof numericValue === "number" ? formatPoints(numericValue) : undefined;
            const displayValue =
              formattedNum !== undefined
                ? hasMultipleOptions
                  ? `${t("voucher-redemption", "voucherCategoryTabs.from")} ${formattedNum}`
                  : formattedNum
                : undefined;

            const priceDisplay =
              mrp && typeof mrp === "number"
                ? hasMultipleOptions
                  ? `₹${mrp.toLocaleString("en-IN")} onwards`
                  : `₹${mrp.toLocaleString("en-IN")}`
                : undefined;

            const iconSrc = getCurrencyIconPath(activeCurrency);
            const iconAlt =
              activeCurrency === CurrencyType.Points
                ? t("common", "labels.points")
                : t("common", "labels.miles");

            return (
              <div
                key={productId}
                className={cn("snap-start shrink-0 flex flex-col", isOutOfStock && "opacity-50")}
              >
                {/* Card (Image + badges) */}
                <Link href={`/vouchers/${uuid}/${slug || "details"}`} className="block">
                  <div className="flex flex-col bg-white shadow-sm transition-shadow hover:shadow-md overflow-hidden">
                    <div className="relative w-[160px] h-[160px] overflow-hidden bg-white flex items-center justify-center rounded-[8px] border-2 border-gray-200 p-2 gap-2 rotate-0 opacity-100">
                      {image ? (
                        <div className="relative w-full h-full" style={{ marginTop: "-25%" }}>
                          <Image
                            src={image}
                            alt={name}
                            fill
                            className="object-contain"
                            sizes="160px"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-full bg-white" />
                      )}

                      {priceDisplay && (
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
                          <div className="bg-gray-100 px-2 py-1 md:px-3 md:py-1.5 rounded-sm inline-block">
                            <span
                              className="text-xs md:text-sm font-semibold text-[#97144D] whitespace-nowrap"
                              style={{ fontFamily: "var(--font-lato)" }}
                            >
                              {priceDisplay}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* OUT OF STOCK Banner */}
                      {lmsProductInfo && !lmsProductInfo.isInStock && (
                        <div className="absolute top-0 left-0 right-0 bg-gray-500/90 text-white text-xs md:text-sm px-2 py-1.5 md:py-2 font-medium text-center">
                          {t("product", "productCard.outOfStock")}
                        </div>
                      )}
                    </div>
                  </div>
                </Link>

                {/* Voucher Info BELOW card */}
                <div className="flex flex-col gap-1.5 md:gap-2 mt-2">
                  <h3
                    className="text-sm md:text-base font-semibold text-gray-900 leading-tight line-clamp-2"
                    title={brand}
                    style={{ fontFamily: "var(--font-lato)" }}
                  >
                    {brand}
                  </h3>

                  <div
                    className="text-xs md:text-sm text-gray-600 font-normal"
                    style={{ fontFamily: "var(--font-lato)" }}
                  >
                    {redeemType === "online"
                      ? t("voucher-redemption", "voucherCategoryTabs.online")
                      : redeemType === "offline"
                        ? t("voucher-redemption", "voucherCategoryTabs.inStore")
                        : t("voucher-redemption", "voucherCategoryTabs.inStoreOnline")}
                  </div>

                  {displayValue && (
                    <div className="flex items-center gap-1.5 md:gap-2">
                      {iconSrc && (
                        <img src={iconSrc} alt={iconAlt} className="w-4 h-4 md:w-5 md:h-5" />
                      )}
                      <span
                        className="text-xs md:text-sm font-semibold text-gray-900"
                        style={{ fontFamily: "var(--font-lato)" }}
                      >
                        {displayValue}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
