"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useGetAllProducts, usePrefetchProductDetails } from "@/apis/cms/cmsApis";
import { ProductDetails, ProductType } from "@/common/cmsEntities/productEntities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { unwrapEntity, unwrapRelation } from "@/lib/cms/strapiAdapter";
import { usePreviewMode, withPreviewHref } from "@/hooks/usePreviewMode";

interface VoucherBrandPriceOptionsProps {
  voucherProduct: ProductDetails;
  currentUuid: string;
  className?: string;
}

export default function VoucherBrandPriceOptions({
  voucherProduct,
  currentUuid,
  className,
}: VoucherBrandPriceOptionsProps) {
  const { activeCurrency } = useActiveCurrency();
  const prefetchProductDetails = usePrefetchProductDetails();
  const isPreviewMode = usePreviewMode();

  const firstBrand = unwrapEntity<any>(unwrapRelation(voucherProduct.brands)[0]);
  const brandName = firstBrand?.name?.trim();
  const brandSlug = firstBrand?.slug?.trim();

  const categorySlug = unwrapRelation(voucherProduct.categories)
    .map((c: any) => unwrapEntity<any>(c).slug)
    .find((slug: string | undefined) => slug?.toLowerCase() !== "instant-vouchers");

  const { data, isLoading } = useGetAllProducts({
    page: 1,
    perPage: 100,
    productType: ProductType.digital_voucher,
    ...(brandSlug ? { brandSlugs: [brandSlug] } : { categorySlug }),
  });

  const sortedProducts = useMemo(() => {
    const all = data?.data || [];
    const withPrice = all
      .filter(
        (p) =>
          p.lmsProductInfo &&
          typeof p.lmsProductInfo === "object" &&
          Object.keys(p.lmsProductInfo).length > 0
      )
      .filter(
        (p) =>
          !brandSlug ||
          !brandName ||
          (p.brand && p.brand.trim().toLowerCase() === brandName.toLowerCase())
      );

    const getValue = (p: (typeof withPrice)[0]): number => {
      const lmsProductCurrency = p.lmsProductInfo!.productCurrencies?.[activeCurrency];
      const val = lmsProductCurrency?.productCurrencyValue;
      return typeof val === "number" && !isNaN(val) ? val : Infinity;
    };

    return [...withPrice].sort((a, b) => getValue(a) - getValue(b));
  }, [data?.data, activeCurrency, brandName, brandSlug]);

  useEffect(() => {
    sortedProducts.forEach((product) => {
      const productUuid = product.uuid || product.productId;
      if (!productUuid || productUuid === currentUuid) return;

      void prefetchProductDetails({
        productType: ProductType.digital_voucher,
        uuid: productUuid,
        preview: isPreviewMode,
      });
    });
  }, [sortedProducts, currentUuid, prefetchProductDetails, isPreviewMode]);

  if (isLoading || (!brandName && !brandSlug) || sortedProducts.length <= 1) {
    return null;
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {sortedProducts.map((product) => {
        const productUuid = product.uuid || product.productId;
        const productSlug = product.slug || "details";
        const isActive = productUuid === currentUuid;
        const mrp = product.lmsProductInfo?.mrp;
        const priceText = typeof mrp === "number" ? `₹${mrp.toLocaleString("en-IN")}` : "";

        const href = withPreviewHref(`/vouchers/${productUuid}/${productSlug}`, isPreviewMode);

        return (
          <Link
            key={productUuid}
            href={href}
            className={cn(
              "inline-flex items-center justify-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              isActive
                ? "border-[#ED1164] bg-[#ED1164] text-white"
                : "border-[#D4D4D4] bg-white text-[#2D2D2D] hover:border-[#ED1164]"
            )}
            aria-current={isActive ? "page" : undefined}
          >
            <span className="truncate" title={priceText}>
              {priceText}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
