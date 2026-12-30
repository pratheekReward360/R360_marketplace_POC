"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Product } from "@/common/cmsEntities/productEntities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useToggleWishListItem } from "@/apis/lms/wishlistApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useContent } from "@/Provider/ContentProvider";
import { getProductDetailsRoute, navigateApp, properPath } from "@/lib/pathUtils";
import {
  trackAddToWishlist,
  trackProductClicked,
  trackRemoveFromWishlist,
} from "@/lib/analytics/events";
import { toast } from "@/lib/toast";

interface ProductCardProps {
  product: Product;
  wishListId?: number;
  categorySlug?: string;
  className?: string;
}

const ProductCard = ({ product, wishListId, categorySlug, className }: ProductCardProps) => {
  const { t } = useContent();
  const { productId, name, image, isNew } = product;

  const { productCurrencies, discount, isUnavailable, isInStock } = product.lmsProductInfo || {};

  const { activeCurrency } = useActiveCurrency();

  const { mutateAsync: toggleWishlistItem } = useToggleWishListItem();

  const points = productCurrencies?.[activeCurrency]?.productCurrencyValue;
  const isOutOfStock = !isUnavailable && isInStock === false;
  const imageSrc = image || properPath("/placeholder.jpg");

  // Buffer card for products missing LMS price/stock data
  if (isUnavailable) {
    return (
      <div
        className={`block h-full cursor-not-allowed ${className ?? ""}`}
        aria-disabled="true"
        title={t("product", "productCard.productNotFound")}
      >
        <div className="h-full flex flex-col">
          <div className="bg-[#F3F5F7] relative overflow-hidden mb-2 md:mb-3 rounded-md md:rounded-lg">
            <div className="relative aspect-[4/5] md:aspect-[3/2] flex items-center justify-center overflow-hidden">
              <div className="w-[90%] h-[90%] relative overflow-hidden">
                <Image
                  src={imageSrc}
                  alt={name}
                  fill
                  className="object-contain"
                  style={{ mixBlendMode: "multiply" }}
                />
              </div>
              <div className="absolute inset-0 z-[5] flex items-center justify-center bg-black/45">
                <span className="bg-gray-800/90 text-white text-xs md:text-sm px-3 py-1.5 font-semibold tracking-wide rounded-sm text-center">
                  {t("product", "productCard.productNotFound")}
                </span>
              </div>
            </div>
          </div>
          <div className="space-y-0.5 flex-grow">
            <h2
              className="font-medium text-xs md:text-sm text-gray-900 leading-tight line-clamp-2"
              title={name}
            >
              {name}
            </h2>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link
      href={getProductDetailsRoute(product, categorySlug)}
      className={`block group h-full ${className}`}
      onClick={() => {
        trackProductClicked({ currencyType: activeCurrency, source: "product_card", product });
      }}
    >
      <div className="h-full flex flex-col">
        {/* Product Image Container */}
        <div className="bg-[#F3F5F7] relative overflow-hidden mb-2 md:mb-3 duration-300 rounded-md md:rounded-lg">
          <div className="relative aspect-[4/5] md:aspect-[3/2] flex items-center justify-center overflow-hidden">
            {/* Image container with smooth transition effect */}
            <div className="w-[90%] h-[90%] relative overflow-hidden">
              <Image
                src={imageSrc}
                alt={name}
                fill
                className="object-contain transform transition-transform duration-600 ease-out will-change-transform group-hover:scale-[1.1]"
                style={{ mixBlendMode: "multiply" }}
              />
            </div>

            {/* Wishlist Button */}
            <button
              className="absolute top-2 right-2 md:top-3 md:right-3 w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded-full bg-white shadow-sm md:shadow-md z-10"
              aria-label={
                wishListId
                  ? t("product", "productCard.removeFromWishlist")
                  : t("product", "productCard.addToWishlist")
              }
              onClick={async (e) => {
                e.preventDefault();
                e.stopPropagation();

                try {
                  const updated = await toggleWishlistItem?.({
                    currencyType: activeCurrency,
                    productId,
                    wishListId: wishListId,
                  });

                  if (updated === undefined) return;

                  if (wishListId) {
                    trackRemoveFromWishlist({
                      currencyType: activeCurrency,
                      source: "product_card",
                      product,
                    });
                    toast.success(t("common", "messages.removedFromWishlist"), {
                      display: "toast",
                      productImage: image,
                      autoCloseMs: 3000,
                    });
                  } else {
                    trackAddToWishlist({
                      currencyType: activeCurrency,
                      source: "product_card",
                      product,
                    });
                    toast.success(t("common", "messages.addedToWishlist"), {
                      productImage: image,
                      buttons: [
                        {
                          label: t("common", "buttons.continueShopping") || "Continue shopping",
                          onClick: () => {},
                          variant: "outline",
                        },
                        {
                          label: t("common", "buttons.viewWishlist"),
                          onClick: () => navigateApp("/wishlist"),
                          variant: "primary",
                        },
                      ],
                    });
                  }
                } catch (err: any) {
                  if (!!err._isToastShown) {
                    return;
                  }

                  toast.error(t("common", "messages.wishlistUpdateFailed"), {
                    buttons: [
                      {
                        label: t("common", "buttons.tryAgain") || "Try again",
                        onClick: () => {},
                        variant: "outline",
                      },
                      {
                        label: t("common", "buttons.ok") || "OK",
                        onClick: () => {},
                        variant: "primary",
                      },
                    ],
                  });
                }
              }}
            >
              <Heart
                size={14}
                className={`${wishListId ? "text-[#A11450] fill-[#A11450]" : "text-gray-600"} md:w-4 md:h-4`}
              />
            </button>

            {/* Badges */}
            <div className="absolute top-2 left-0 flex flex-col gap-1 md:gap-1.5">
              {isNew && (
                <span className="bg-green-500 text-white text-xs px-2 py-0.5 md:px-2.5 md:py-1 font-bold">
                  {t("product", "productCard.new")}
                </span>
              )}
              {!!discount && (
                <span className="bg-green-500 text-white text-xs px-2 py-0.5 md:px-2.5 md:py-1 font-bold">
                  {t("product", "productCard.off", { discount })}
                </span>
              )}
            </div>

            {/* OUT OF STOCK Banner */}
            {isOutOfStock && (
              <div className="absolute bottom-0 left-0 right-0 bg-gray-500 text-white text-xs md:text-sm px-2 py-1 md:py-1.5 font-medium text-center">
                {t("product", "productCard.outOfStock")}
              </div>
            )}
          </div>
        </div>

        {/* Product Info */}
        <div className="space-y-0.5 flex-grow">
          <h2
            className="font-medium text-xs md:text-sm text-gray-900 leading-tight line-clamp-2"
            title={name}
          >
            {name}
          </h2>
          <div className="flex items-center justify-between">
            <div>
              <span className="font-bold text-sm md:text-base lg:text-lg text-gray-900 flex items-center gap-1 md:gap-1.5">
                <ActiveCurrencyIcon size={16} /> {points?.toLocaleString("en-IN")}
              </span>
              {!!discount && (
                <div className="text-green-600 text-xs md:text-sm font-medium md:mt-1">
                  {t("product", "productCard.off", { discount })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
