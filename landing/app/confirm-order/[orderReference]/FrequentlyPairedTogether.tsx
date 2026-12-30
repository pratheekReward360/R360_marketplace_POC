"use client";

import { useRef, useCallback, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import {
  useGetAllProducts,
  useGetAvailableProductFilters,
  useGetProductDetails,
} from "@/apis/cms/cmsApis";
import { ProductType } from "@/common/cmsEntities/productEntities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetWishList } from "@/apis/lms/wishlistApis";
import { Button } from "@/components/ui/button";
import { DsSkeleton } from "@am92/react-design-system";
import Link from "next/link";
import { useContent } from "@/Provider/ContentProvider";
import { cn } from "@/lib/utils";

interface FrequentlyPairedTogetherProps {
  purchasedProductCategory: string | null;
  purchasedProductId: string;
  purchasedProductUuid?: string;
  purchasedProductType?: ProductType;
  mainCategorySlug?: string;
}

export default function FrequentlyPairedTogether({
  purchasedProductCategory,
  purchasedProductId,
  purchasedProductUuid,
  purchasedProductType,
  mainCategorySlug,
}: FrequentlyPairedTogetherProps) {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  // Fetch the purchased product's details to get its sub-category slugs
  const { data: purchasedProductDetails } = useGetProductDetails({
    uuid: purchasedProductUuid || "",
    productType: purchasedProductType || ProductType.physical,
  });

  // Fetch all available sub-categories for the main category
  const { data: availableFilters } = useGetAvailableProductFilters({
    categorySlug: mainCategorySlug || "",
  });

  // Compute sub-category slugs to include: all sub-cats EXCEPT the purchased product's
  const subCategorySlugsToFetch = useMemo(() => {
    if (!availableFilters?.subCategories?.length) return undefined;

    const purchasedSubCatSlugs = new Set(
      (purchasedProductDetails?.subCategories || []).map((sc: any) => sc.slug).filter(Boolean)
    );

    // If we don't know the purchased sub-category yet, don't filter
    if (purchasedSubCatSlugs.size === 0) return undefined;

    const remaining = availableFilters.subCategories
      .filter((sc) => !purchasedSubCatSlugs.has(sc.slug))
      .map((sc) => sc.slug);

    return remaining.length > 0 ? remaining : undefined;
  }, [availableFilters, purchasedProductDetails]);

  // Fetch products, scoped to sub-categories that exclude the purchased product's sub-category
  const { data: productsData, isFetching } = useGetAllProducts({
    categorySlug: mainCategorySlug,
    productType: ProductType.physical,
    page: 1,
    perPage: 30,
    subCategorySlugs: subCategorySlugsToFetch,
  });

  const { data: wishList } = useGetWishList({ currencyType: activeCurrency });

  // Exclude purchased product and out-of-stock items (success / failure cross-sell)
  const filteredProducts = useMemo(
    () =>
      (productsData?.data || []).filter(
        (product) => product.productId !== purchasedProductId && product.lmsProductInfo?.isInStock
      ),
    [productsData?.data, purchasedProductId]
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAmount = 320;

  const scrollLeft = useCallback(() => {
    scrollRef.current?.scrollBy({ left: -scrollAmount, behavior: "smooth" });
  }, []);

  const scrollRight = useCallback(() => {
    scrollRef.current?.scrollBy({ left: scrollAmount, behavior: "smooth" });
  }, []);

  if (!mainCategorySlug) {
    return null;
  }

  if (isFetching) {
    return (
      <div className="w-full relative px-5 md:px-0">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between mt-8 mb-4">
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{
              width: { xs: "200px", md: "300px" },
              height: { xs: "20px", md: "36px" },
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

        {/* Products Skeleton */}
        <div className="flex gap-6 overflow-x-auto hide-scrollbar snap-x snap-mandatory pb-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="snap-start shrink-0 w-[70%] sm:w-[45%] md:w-[30%] lg:w-[20%] flex flex-col"
            >
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  aspectRatio: { xs: "3/2", md: "4/5" },
                  borderRadius: "4px",
                }}
              />
              <div className="px-1 pt-2">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "80%",
                    height: "16px",
                    mb: 1,
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "60%",
                    height: "20px",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (filteredProducts.length === 0) {
    return null;
  }

  return (
    <div className="w-full relative mt-8 mb-10">
      {/* Header */}
      <div className="flex items-center justify-between mt-8 mb-4">
        <h3
          className="text-base md:text-3xl font-lato text-normal"
          style={{
            fontFamily: "var(--font-lato), Lato, sans-serif",
            fontWeight: 700,
            color: "#111928",
            lineHeight: "1.2",
          }}
        >
          {t("confirm-order", "frequentlyPairedTogether.title")}
        </h3>

        <Link
          href={`/store/${mainCategorySlug}`}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[#F9F9F9] text-[#97144D] text-sm font-medium leading-4 border border-gray-100 rounded-lg hover:underline"
        >
          {t("confirm-order", "frequentlyPairedTogether.viewAll")}
        </Link>
      </div>

      {/* Carousel with arrows */}
      <div className="relative">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            "absolute left-0 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-gray-200 bg-white shadow-md",
            "hover:bg-gray-50 hover:border-gray-300 transition-colors",
            "hidden sm:flex items-center justify-center"
          )}
          onClick={scrollLeft}
          aria-label="Previous products"
        >
          <ChevronLeft className="h-5 w-5 text-gray-700" strokeWidth={1.5} />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            "absolute right-0 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-gray-200 bg-white shadow-md",
            "hover:bg-gray-50 hover:border-gray-300 transition-colors",
            "hidden sm:flex items-center justify-center"
          )}
          onClick={scrollRight}
          aria-label="Next products"
        >
          <ChevronRight className="h-5 w-5 text-gray-700" strokeWidth={1.5} />
        </Button>

        {/* Horizontal Scrollable List */}
        <div
          ref={scrollRef}
          className="flex gap-6 overflow-x-auto hide-scrollbar snap-x snap-mandatory pb-2"
        >
          {filteredProducts.map((product) => {
            const wishListId = wishList?.get(product.productId);
            return (
              <div
                key={product.uuid}
                className="snap-start shrink-0 w-[70%] sm:w-[45%] md:w-[30%] lg:w-[20%] flex flex-col"
              >
                <ProductCard
                  product={product}
                  wishListId={wishListId}
                  categorySlug={mainCategorySlug}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
