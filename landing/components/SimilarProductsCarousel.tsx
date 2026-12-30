"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import { ProductDetails, ProductType } from "@/common/cmsEntities/productEntities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { Card, CardContent } from "@/components/ui/card";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { unwrapEntity, unwrapRelation } from "@/lib/cms/strapiAdapter";

interface SimilarProductsCarouselProps {
  category: string;
  product: ProductDetails;
}

export default function SimilarProductsCarousel({
  category,
  product,
}: SimilarProductsCarouselProps) {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  const subCategories = unwrapRelation(product.subCategories)
    .map((it: any) => unwrapEntity<any>(it).slug)
    .filter(Boolean);
  const hasSubCategories = subCategories.length > 0;

  const { data, isLoading, isFetching } = useGetAllProducts({
    page: 1,
    perPage: 100,
    productType: ProductType.physical,
    categorySlug: category,
    subCategorySlugs: hasSubCategories ? subCategories : undefined,
  });

  const products = data?.data || [];
  const currentUuid = product?.uuid;
  const currentProductId = product?.productId;
  const similarProducts = products
    .filter(
      (p) =>
        p.uuid !== currentUuid && p.productId !== currentProductId && p.lmsProductInfo?.isInStock
    )
    .sort((a, b) => {
      const aInStock = a.lmsProductInfo?.isInStock ?? true;
      const bInStock = b.lmsProductInfo?.isInStock ?? true;
      if (aInStock === bInStock) return 0;
      return aInStock ? -1 : 1; // in-stock first
    });
  const isLoadingData = isLoading || isFetching;

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAmount = 320;

  const scrollLeft = useCallback(() => {
    scrollRef.current?.scrollBy({ left: -scrollAmount, behavior: "smooth" });
  }, []);

  const scrollRight = useCallback(() => {
    scrollRef.current?.scrollBy({ left: scrollAmount, behavior: "smooth" });
  }, []);

  // Don't render anything if there are no products
  if (!isLoadingData && similarProducts.length === 0) {
    return null;
  }

  if (isLoadingData) {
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

  return (
    <div className="w-full relative px-5 md:px-0">
      {/* Header */}
      <div className="flex items-center justify-between mt-8 mb-4">
        <h3
          className="text-base md:text-3xl font-lato text-normal"
          style={{
            fontFamily: "var(--font-lato), Lato, sans-serif",
            fontWeight: 700, // Using 700 since that's one of the available weights
            color: "#111928",
            lineHeight: "1.2",
          }}
        >
          {t("landing-page", "similarProducts.title")}
        </h3>

        <Link
          id="similar-products-view-all-button"
          href={`/store/${category}`}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[#F9F9F9] text-[#97144D] text-sm font-medium leading-4 border border-gray-100 rounded-lg hover:underline"
        >
          {t("landing-page", "similarProducts.viewAll")}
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
          className="
        flex gap-6 overflow-x-auto hide-scrollbar
        snap-x snap-mandatory 
        pb-2
      "
        >
          {similarProducts.map((similarProduct) => {
            const { productId, uuid, slug, name, image, category, lmsProductInfo, isNew } =
              similarProduct;

            const { productCurrencies, discount } = lmsProductInfo || {};
            const points = productCurrencies[activeCurrency].productCurrencyValue;

            const isOutOfStock = lmsProductInfo && !lmsProductInfo.isInStock;

            return (
              <div
                key={productId}
                className={cn(
                  "snap-start shrink-0 w-[70%] sm:w-[45%] md:w-[30%] lg:w-[20%] flex flex-col",
                  isOutOfStock && "opacity-50"
                )}
              >
                {/* Card (Image + wishlist + badges) */}
                <Link
                  href={`/store/${category}/${uuid}/${slug || "details"}`}
                  className="block group/product"
                >
                  <Card className="h-full overflow-hidden border-none shadow-none">
                    {/* Aspect ratio 1/1 enforced here */}
                    <div className="relative bg-[#F3F5F7] aspect-[3/2] md:aspect-[4/5] flex items-center justify-center overflow-hidden">
                      {image && (
                        <div className="relative w-[85%] h-[85%]">
                          <Image
                            src={image}
                            alt={name}
                            fill
                            className="object-contain transition-transform duration-300 group-hover/product:scale-110"
                            style={{ mixBlendMode: "multiply" }}
                          />
                        </div>
                      )}

                      {/* Heart icon removed */}

                      {/* Badges */}
                      <div className="absolute top-2 left-2 flex flex-col gap-1">
                        {isNew && (
                          <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded font-medium">
                            NEW
                          </span>
                        )}
                        {!!discount && (
                          <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded font-medium">
                            {discount}% OFF
                          </span>
                        )}
                      </div>

                      {/* OUT OF STOCK Banner */}
                      {lmsProductInfo && !lmsProductInfo.isInStock && (
                        <div className="absolute bottom-0 left-0 right-0 bg-gray-500 text-white text-xs px-2 py-1 font-medium text-center">
                          {t("product", "productCard.outOfStock")}
                        </div>
                      )}
                    </div>
                  </Card>
                </Link>

                {/* Product Info BELOW card */}
                <CardContent className="px-1 pt-2">
                  {name && (
                    <p
                      className="text-base font-medium leading-tight text-gray-900 line-clamp-2"
                      title={name}
                    >
                      {name}
                    </p>
                  )}
                  {points && (
                    <div className="flex items-center mt-1">
                      <span className="font-bold text-sm md:text-base text-gray-900 flex items-center gap-1">
                        <ActiveCurrencyIcon size={16} /> {points.toLocaleString("en-IN")}
                      </span>
                      {!!discount && (
                        <div className="text-green-600 text-xs font-medium ml-2">
                          {discount}% OFF
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
