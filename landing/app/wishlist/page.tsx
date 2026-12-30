"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import Image from "@/components/ImageWithFallback";
import { useClearWishList, useGetWishList, useToggleWishListItem } from "@/apis/lms/wishlistApis";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import ProductCard from "@/components/ProductCard";
import { DsSkeleton } from "@am92/react-design-system";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetCart, useToggleCartItem } from "@/apis/lms/cartApis";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import { useContent } from "@/Provider/ContentProvider";
import { navigateApp, properPath } from "@/lib/pathUtils";
import { useAuthStore } from "@/app/(login)/authStore";
import {
  trackAddToCart,
  trackAddToWishlist,
  trackRemoveFromCart,
  trackWishlistCleared,
} from "@/lib/analytics/events";
import { transformApiMessage } from "@/lib/messageTransformer";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { toast } from "@/lib/toast";

export default function WishlistPage() {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();
  const { isLoggingIn } = useAuthStore();

  const {
    data: wishList,
    isFetching: isFetchingWishList,
    isLoading: isLoadingWishList,
  } = useGetWishList({
    currencyType: activeCurrency,
  });
  const {
    data: wishedProducts,
    isFetching: isFetchingItems,
    isLoading: isLoadingItems,
  } = useGetProductsByIds(wishList ? Array.from(wishList.keys()) : []);

  const { mutateAsync: clearWishList } = useClearWishList();
  const { mutateAsync: toggleWishListItem } = useToggleWishListItem();

  const { data: cart } = useGetCart({
    currencyType: activeCurrency,
  });
  const { mutateAsync: toggleCartItem } = useToggleCartItem();

  const handleClearWishlist = async () => {
    try {
      trackWishlistCleared({ currencyType: activeCurrency, previous_count: wishList?.size || 0 });
      await clearWishList({ currencyType: activeCurrency });
      toast.success(t("wishlist", "clearedSuccess"), {
        display: "toast",
        autoCloseMs: 3000,
      });
    } catch {
      toast.error(t("wishlist", "clearFailed"), {
        buttons: [
          {
            label: t("common", "buttons.tryAgain") || "Try again",
            onClick: () => {},
            variant: "outline",
          },
          { label: t("common", "buttons.ok") || "OK", onClick: () => {}, variant: "primary" },
        ],
      });
    }
  };

  const handleCartToggle = async (product: Product) => {
    if (!product) return;

    const productId = product.productId;
    const isInCart = !!cart?.has(productId);
    const isOutOfStock = product.lmsProductInfo && !product.lmsProductInfo.isInStock;

    if (!isInCart && isOutOfStock) {
      toast.error(t("cart", "orderSummary.outOfStockCannotAdd"), {
        productImage: product.image,
        buttons: [
          {
            label: t("common", "buttons.addToWishlist"),
            onClick: () => {
              if (wishList?.has(productId)) return;
              void toggleWishListItem({
                currencyType: activeCurrency,
                productId,
              }).then((updated) => {
                if (updated) {
                  trackAddToWishlist({
                    currencyType: activeCurrency,
                    source: "wishlist_out_of_stock_toast",
                    product,
                  });
                }
              });
            },
            variant: "outline",
          },
          { label: t("common", "buttons.ok"), onClick: () => {}, variant: "primary" },
        ],
      });
      return;
    }

    try {
      const updated = await toggleCartItem({
        currencyType: activeCurrency,
        productId: productId,
        cartItemId: cart?.get(productId)?.cartItemId,
        quantity: 1,
        productType: product.productType,
      });

      if (updated === undefined) return;

      if (isInCart) {
        trackRemoveFromCart({
          currencyType: activeCurrency,
          quantity: 1,
          source: "wishlist",
          product,
        });
        toast.success(t("common", "messages.removedFromCart"), {
          productImage: product.image,
          buttons: [
            {
              label: t("common", "buttons.addToWishlist"),
              onClick: () => {
                if (wishList?.has(productId)) return;
                void toggleWishListItem({
                  currencyType: activeCurrency,
                  productId,
                }).then((updated) => {
                  if (updated) {
                    trackAddToWishlist({
                      currencyType: activeCurrency,
                      source: "wishlist_removed_from_cart_toast",
                      product,
                    });
                  }
                });
              },
              variant: "outline",
            },
            { label: t("common", "buttons.ok"), onClick: () => {}, variant: "primary" },
          ],
        });
      } else {
        trackAddToCart({ currencyType: activeCurrency, quantity: 1, source: "wishlist", product });
        toast.success(t("common", "messages.addedToCart"), {
          productImage: product.image,
          ...(product.productType === ProductType.digital_voucher
            ? {
                description: product.name,
                redeemType: product.redeemType,
              }
            : {}),
          buttons: [
            {
              label: t("common", "buttons.continueShopping"),
              onClick: () => {},
              variant: "outline",
            },
            {
              label: t("common", "buttons.viewCart"),
              onClick: () => navigateApp("/cart"),
              variant: "primary",
            },
          ],
        });
      }
    } catch (error: any) {
      if (!error?._isToastShown) {
        const msg = error?.response?.data?.statusDesc;
        const itemType =
          product.productType === ProductType.digital_voucher ? "voucher" : "product";
        const transformedMessage = msg
          ? transformApiMessage(msg, activeCurrency as any, itemType as any)
          : undefined;

        toast.error(t("common", "messages.cartUpdateFailed"), {
          description: transformedMessage,
          buttons: [
            {
              label: t("common", "buttons.tryAgain") || "Try again",
              onClick: () => {},
              variant: "outline",
            },
            { label: t("common", "buttons.ok") || "OK", onClick: () => {}, variant: "primary" },
          ],
        });
      }
    }
  };

  const breadcrumbItems = [
    { label: t("wishlist", "breadcrumb.home"), href: "/" },
    { label: t("wishlist", "breadcrumb.wishlist") },
  ];

  const shouldShowSkeleton =
    isLoggingIn ||
    isFetchingWishList ||
    isLoadingWishList ||
    (wishList?.size ? isFetchingItems || isLoadingItems : false);

  if (shouldShowSkeleton) {
    return (
      <div>
        <Breadcrumb items={breadcrumbItems} />
        <main className="page-main-container px-4 md:px-0">
          <div className="flex justify-between items-center mb-6 gap-4">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: 160,
                height: 28,
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: 120,
                height: 40,
                borderRadius: 1.5,
                flexShrink: 0,
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="flex flex-col gap-3 w-full max-w-[288px] mx-auto">
                {/* ProductCard skeleton - matches aspect 4/5 mobile, 3/2 md+ */}
                <div className="bg-[#F3F5F7] rounded-md md:rounded-lg overflow-hidden">
                  <div className="aspect-[4/5] md:aspect-[3/2] w-full">
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{
                        width: "100%",
                        height: "100%",
                        borderRadius: 0,
                      }}
                    />
                  </div>
                </div>
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "100%",
                    height: 44,
                    borderRadius: 1.5,
                  }}
                />
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  const wishlistItems = wishedProducts || [];

  if (wishlistItems.length === 0) {
    return (
      <div>
        <Breadcrumb items={breadcrumbItems} />

        <div className="page-main-container flex flex-col items-center justify-center min-h-[60vh] text-center py-12">
          {/* Illustration */}
          <div className="relative mb-6 md:mb-8 flex items-center justify-center">
            <Image
              src={properPath("/assets/empty-wishlist-illustration.png")}
              alt={t("wishlist", "empty.imageAlt")}
              width={300}
              height={300}
              className="w-48 h-48 md:w-64 md:h-64 object-contain"
            />
          </div>

          {/* Title */}
          <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 mb-3">
            {t("wishlist", "empty.title")}
          </h1>

          {/* Description */}
          <p className="text-gray-600 mb-8 max-w-md text-base md:text-lg">
            {t("wishlist", "empty.description")}
          </p>

          {/* Shop Now Button */}
          <Button
            className="bg-[#A11450] hover:bg-[#8a1647] text-white px-8 py-4 text-base md:text-lg"
            onClick={() => router.push("/store")}
          >
            {t("wishlist", "empty.shopNowButton")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Breadcrumb items={breadcrumbItems} />

      <main className="page-main-container px-5 pt-4 md:px-0">
        <div className="flex justify-between items-center mb-6 gap-3">
          <h1 className="text-xl sm:text-2xl font-semibold">{t("wishlist", "title")}</h1>
          <Button
            variant="outline"
            className="text-gray-600 border-gray-300 flex-shrink-0 text-xs sm:text-sm px-2 py-1 sm:px-4 sm:py-2 h-auto"
            onClick={handleClearWishlist}
          >
            {t("wishlist", "clearWishlist")}
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {wishlistItems.map((item) => {
            const isInCart = cart?.has(item.productId);
            const isOutOfStock = item.lmsProductInfo && !item.lmsProductInfo.isInStock;
            const isAddDisabled = isOutOfStock && !isInCart;

            return (
              <div className="flex flex-col gap-3 w-full" key={item.productId}>
                <ProductCard product={item} wishListId={wishList?.get(item.productId)} />

                {/* Add to Cart button - disabled when out of stock and not in cart */}
                <Button
                  variant="outline"
                  className="w-full border border-[#D4D4D4] text-[#A11450] bg-[#F9F9F9] hover:bg-[#F0F0F0] hover:text-[#A11450] flex items-center justify-center gap-1.5 md:gap-2 text-xs sm:text-sm md:text-base disabled:opacity-60 disabled:cursor-not-allowed"
                  onClick={() => handleCartToggle(item)}
                  disabled={isAddDisabled}
                >
                  <span className="truncate">
                    {isInCart
                      ? t("wishlist", "removeFromCart")
                      : isAddDisabled
                        ? t("product", "productCard.outOfStock")
                        : "Move to cart"}
                  </span>
                </Button>
              </div>
            );
          })}
        </div>
      </main>

      <ScrollToTopButton />
    </div>
  );
}
