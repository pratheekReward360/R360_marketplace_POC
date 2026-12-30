"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Heart, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import Image from "@/components/ImageWithFallback";
import { useGetProductDetails } from "@/apis/cms/cmsApis";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useGetWishList, useToggleWishListItem } from "@/apis/lms/wishlistApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import useDebounce from "@/hooks/useDebounce";
import { useGetCart, useToggleCartItem, useUpdateCartItem } from "@/apis/lms/cartApis";
import { useAuthStore } from "@/app/(login)/authStore";
import { ProductType } from "@/common/cmsEntities/productEntities";
import VoucherRedemptionComponent from "./VoucherRedemptionComponent";
import VoucherBrandPriceOptions from "./VoucherBrandPriceOptions";
import { useContent } from "@/Provider/ContentProvider";
import SimilarVouchersCarousel from "@/components/SimilarVouchersCarousel";
import VoucherHighlightsCarousel from "@/components/VoucherHighlightsCarousel";
import { DsSkeleton } from "@am92/react-design-system";
import { toast } from "@/lib/toast";
import Spinner from "@/components/Spinner";
import NotFoundView from "@/components/NotFoundView";
import {
  trackAddToCart,
  trackAddToWishlist,
  trackPdpQuantityChanged,
  trackRemoveFromCart,
  trackRemoveFromWishlist,
  trackVoucherViewed,
} from "@/lib/analytics/events";
import { transformApiMessage } from "@/lib/messageTransformer";
import { mediaHighestQualityUrl, unwrapEntity, unwrapRelation } from "@/lib/cms/strapiAdapter";
import { navigateApp } from "@/lib/pathUtils";
import PreviewModeOverlay from "@/components/PreviewModeOverlay";
import { usePreviewMode } from "@/hooks/usePreviewMode";
import RedeemTypePills from "@/components/RedeemTypePills";
import PdpPurchaseStatusMessage from "@/components/PdpPurchaseStatusMessage";
import {
  cannotPurchaseProduct,
  isCatalogProductOutOfStock,
  isCatalogProductUnavailable,
} from "@/lib/productAvailability";

export default function VoucherDetailPage() {
  const { t } = useContent();
  const params = useParams();
  const isPreviewMode = usePreviewMode();
  const uuid = params?.uuid as string;
  const router = useRouter();

  const { activeCurrency } = useActiveCurrency();
  const { isLoggedIn } = useAuthStore();

  const {
    data: voucherProduct,
    isLoading: loading,
    isFetching: isSwitchingDenomination,
    error,
  } = useGetProductDetails({
    productType: ProductType.digital_voucher,
    uuid,
    preview: isPreviewMode,
    keepPreviousData: true,
  });

  const [quantity, setQuantity] = useState(1);
  const [isBuyNowLoading, setIsBuyNowLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");

  const { data: wishList } = useGetWishList({ currencyType: activeCurrency });
  const { mutateAsync: toggleWishlistItem, isPending: isWishlistLoading } = useToggleWishListItem();

  const { data: cart } = useGetCart({ currencyType: activeCurrency });
  const { mutateAsync: toggleCartItem, isPending: isCartLoading } = useToggleCartItem();
  const { mutateAsync: updateCartItem } = useUpdateCartItem();

  const productId = voucherProduct?.productId || "";
  const isInWishList = !!wishList?.has(productId);
  const isInCart = !!cart?.has(productId);
  const cartItem = cart?.get(productId);
  const debouncedQuantity = useDebounce(quantity, 300);
  const skipNextCartUpdateRef = React.useRef(false);
  const isProductUnavailable = isCatalogProductUnavailable(voucherProduct);
  const isOutOfStock = isCatalogProductOutOfStock(voucherProduct);
  const cannotPurchase = cannotPurchaseProduct(voucherProduct);

  const voucherImageUrl = mediaHighestQualityUrl(voucherProduct?.primaryImage);

  useEffect(() => {
    if (cartItem?.quantity != null && cartItem.quantity !== quantity) {
      setQuantity(cartItem.quantity);
      skipNextCartUpdateRef.current = true;
    }
  }, [cartItem?.quantity]);

  useEffect(() => {
    if (isPreviewMode || cannotPurchase) return;
    if (skipNextCartUpdateRef.current) {
      skipNextCartUpdateRef.current = false;
      return;
    }
    if (
      !isInCart ||
      !cartItem ||
      !voucherProduct ||
      quantity !== debouncedQuantity ||
      debouncedQuantity === cartItem.quantity
    )
      return;

    updateCartItem({
      productId,
      cartItemId: cartItem.cartItemId,
      quantity: debouncedQuantity,
      currencyType: activeCurrency,
    })
      .then(() => {
        if (debouncedQuantity > cartItem.quantity) {
          toast.success(t("cart", "cartItem.quantityIncreased"), {
            display: "toast",
            description: t("cart", "cartItem.quantityIncreasedDescription"),
            productImage: voucherImageUrl,
            autoCloseMs: 3000,
          });
        } else if (debouncedQuantity < cartItem.quantity) {
          toast.success(t("cart", "cartItem.quantityDecreased"), {
            display: "toast",
            description: t("cart", "cartItem.quantityDecreasedDescription"),
            productImage: voucherImageUrl,
            autoCloseMs: 3000,
          });
        }
      })
      .catch((error: any) => {
        if (!error?._isToastShown) {
          const msg = error?.response?.data?.statusDesc;
          const itemType =
            voucherProduct?.productType === ProductType.digital_voucher ? "voucher" : "product";
          const transformedMessage = msg
            ? transformApiMessage(msg, activeCurrency as any, itemType)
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
        setQuantity(cartItem.quantity);
      });
  }, [
    quantity,
    debouncedQuantity,
    isInCart,
    cartItem,
    voucherProduct,
    productId,
    activeCurrency,
    updateCartItem,
    t,
    isPreviewMode,
    cannotPurchase,
  ]);
  const didViewRef = React.useRef(false);

  useEffect(() => {
    setQuantity(1);
    didViewRef.current = false;
  }, [uuid]);

  const decreaseQuantity = () =>
    setQuantity((q) => {
      const next = Math.max(1, q - 1);
      if (voucherProduct && next !== q) {
        trackPdpQuantityChanged({
          currencyType: activeCurrency,
          old_quantity: q,
          new_quantity: next,
          source: "voucher_pdp",
          product: voucherProduct,
        });
      }
      return next;
    });
  const increaseQuantity = () =>
    setQuantity((q) => {
      const next = q + 1;
      if (voucherProduct) {
        trackPdpQuantityChanged({
          currencyType: activeCurrency,
          old_quantity: q,
          new_quantity: next,
          source: "voucher_pdp",
          product: voucherProduct,
        });
      }
      return next;
    });

  const handleCartToggle = async (skipLoadingMessage = false) => {
    if (!voucherProduct || isCartLoading || cannotPurchase) return;

    if (!skipLoadingMessage) {
      setLoadingMessage(
        isInCart
          ? t("voucher-redemption", "voucherDetail.removingFromCart") || "Removing from cart..."
          : t("voucher-redemption", "voucherDetail.addingToCart") || "Adding to cart..."
      );
    }

    try {
      const updated = await toggleCartItem({
        currencyType: activeCurrency,
        productId: voucherProduct.productId,
        cartItemId: cart?.get(productId)?.cartItemId,
        quantity: quantity,
        productType: voucherProduct.productType,
      });

      // Only show toast if the action was successful (updated is truthy)
      if (!updated) return;

      const existingQty = cart?.get(productId)?.quantity;
      const cartCount = cart ? cart.size : 0;
      if (isInCart && updated) {
        trackRemoveFromCart({
          currencyType: activeCurrency,
          quantity: existingQty,
          source: "voucher_pdp",
          product: voucherProduct,
        });
        toast.success(t("voucher-redemption", "voucherDetail.removedFromCart"), {
          display: "toast",
          productImage: voucherImageUrl,
        });
        if (quantity > 1) setQuantity(1);
      } else {
        trackAddToCart({
          currencyType: activeCurrency,
          quantity,
          source: "voucher_pdp",
          product: voucherProduct,
        });
        toast.success(t("voucher-redemption", "voucherDetail.addedToCart"), {
          productImage: voucherImageUrl,
          description: voucherProduct.displayName || voucherProduct.name,
          redeemType: voucherProduct.redeemType,
          buttons: [
            {
              label: t("common", "buttons.continueShopping"),
              onClick: () => {},
              variant: "outline",
            },
            {
              label: `${t("common", "buttons.viewCart")} (${cartCount + 1})`,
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
          voucherProduct?.productType === ProductType.digital_voucher ? "voucher" : "product";
        const transformedMessage = msg
          ? transformApiMessage(msg, activeCurrency as any, itemType)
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
    } finally {
      if (!skipLoadingMessage) {
        setLoadingMessage("");
      }
    }
  };

  const handleWishlistToggle = async () => {
    if (!voucherProduct) return;

    const productId = voucherProduct.productId;

    try {
      const updated = await toggleWishlistItem({
        currencyType: activeCurrency,
        productId: productId,
        wishListId: wishList?.get(productId),
      });

      // Only show toast if the action was successful (updated is truthy)
      if (!updated) return;

      if (!isInWishList && updated) {
        trackAddToWishlist({
          currencyType: activeCurrency,
          source: "voucher_pdp",
          product: voucherProduct,
        });
        toast.success(t("voucher-redemption", "voucherDetail.itemAddedToWishlist"), {
          productImage: voucherImageUrl,
          description: voucherProduct.displayName || voucherProduct.name,
          redeemType: voucherProduct.redeemType,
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
      } else {
        trackRemoveFromWishlist({
          currencyType: activeCurrency,
          source: "voucher_pdp",
          product: voucherProduct,
        });
        toast.success(t("voucher-redemption", "voucherDetail.itemRemovedFromWishlist"), {
          display: "toast",
          productImage: voucherImageUrl,
          autoCloseMs: 3000,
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
          { label: t("common", "buttons.ok") || "OK", onClick: () => {}, variant: "primary" },
        ],
      });
    }
  };

  React.useEffect(() => {
    if (isPreviewMode) return;
    if (!voucherProduct) return;
    if (didViewRef.current) return;
    didViewRef.current = true;

    trackVoucherViewed({
      currencyType: activeCurrency,
      quantity,
      source: "voucher_pdp",
      product: voucherProduct,
    });
  }, [activeCurrency, quantity, voucherProduct, isPreviewMode]);

  const wrapPreview = (content: React.ReactNode) =>
    isPreviewMode ? <PreviewModeOverlay>{content}</PreviewModeOverlay> : content;

  const handleBuyNow = async () => {
    if (!voucherProduct || isBuyNowLoading || isCartLoading || cannotPurchase) return;

    setIsBuyNowLoading(true);
    setLoadingMessage(
      t("voucher-redemption", "voucherDetail.redirectingToCart") || "Redirecting to cart..."
    );

    try {
      // If user is not logged in, show login prompt and return early (don't redirect)
      if (!isLoggedIn) {
        if (!isInCart) {
          setLoadingMessage(
            t("voucher-redemption", "voucherDetail.addingToCart") || "Adding to cart..."
          );
          await handleCartToggle(true);
        }
        return;
      }

      // User is logged in, proceed with adding to cart and redirecting
      if (!isInCart) {
        setLoadingMessage(
          t("voucher-redemption", "voucherDetail.addingToCart") || "Adding to cart..."
        );
        await handleCartToggle(true);
      }

      router.push("/cart");
    } finally {
      setIsBuyNowLoading(false);
      setLoadingMessage("");
    }
  };

  const name = voucherProduct?.displayName ?? voucherProduct?.name;
  const brandName = unwrapEntity<any>(
    unwrapRelation((voucherProduct as any)?.brands)[0]
  )?.name?.trim();

  const { mrp, productCurrencies } = voucherProduct?.lmsProductInfo || {};
  const points = productCurrencies?.[activeCurrency]?.productCurrencyValue;

  if (loading) {
    return wrapPreview(
      <div>
        <Breadcrumb
          items={[
            { label: t("voucher-redemption", "voucherPage.breadcrumb.home"), href: "/" },
            {
              label: t("voucher-redemption", "voucherPage.breadcrumb.vouchers"),
              href: "/vouchers",
            },
            { label: t("voucher-redemption", "voucherPage.breadcrumb.voucher") },
          ]}
        />
        <main className="page-main-container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-20">
            {/* Left: Image Skeleton */}
            <div className="relative md:sticky md:top-40 self-start">
              <div className="relative bg-[#F5F5F5] rounded-lg p-6 md:p-10 flex justify-center">
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: { xs: "280px", md: "360px" },
                    height: { xs: "280px", md: "360px" },
                    borderRadius: "12px",
                  }}
                />
              </div>
            </div>
            {/* Right: Content Skeleton */}
            <div className="flex flex-col gap-2 px-2 md:px-0">
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: { xs: "80%", md: "100%" },
                  height: { xs: "32px", md: "40px" },
                }}
              />
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "60%",
                  height: "24px",
                }}
              />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "120px",
                  height: "40px",
                  borderRadius: "4px",
                  mt: 2,
                }}
              />
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "100px",
                  height: "20px",
                  mt: 3,
                }}
              />
              <div className="flex gap-2 mt-2">
                <DsSkeleton
                  variant="circular"
                  animation="wave"
                  sx={{
                    width: "24px",
                    height: "24px",
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "40px",
                    height: "24px",
                  }}
                />
                <DsSkeleton
                  variant="circular"
                  animation="wave"
                  sx={{
                    width: "24px",
                    height: "24px",
                  }}
                />
              </div>
              <div className="flex gap-5 max-w-[450px] pt-5">
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "100%",
                    height: "44px",
                    borderRadius: "6px",
                  }}
                />
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "100%",
                    height: "44px",
                    borderRadius: "6px",
                  }}
                />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isNotFoundError =
    error &&
    ((error as any)?.response?.status === 404 ||
      (error as any)?.response?.data?.error === "Product not found");

  if (isNotFoundError || !voucherProduct) {
    return wrapPreview(
      <NotFoundView
        title={t("voucher-redemption", "voucherDetail.notFound")}
        description={t("voucher-redemption", "voucherDetail.notFoundDescription")}
        listingHref="/vouchers"
        listingLabel={t("voucher-redemption", "voucherDetail.backToVouchers")}
      />
    );
  }

  if (error) {
    return wrapPreview(
      <div className="flex items-center justify-center min-h-screen text-red-600">
        {(error as any)?.response?.data?.error || t("voucher-redemption", "voucherDetail.error")}
      </div>
    );
  }

  const isLoading = isCartLoading || isBuyNowLoading || isWishlistLoading;

  return wrapPreview(
    <div>
      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="flex flex-col items-center justify-center gap-4">
            <Spinner className="w-12 h-12" />
            <p className="text-center text-base font-medium text-white">
              {loadingMessage ||
                (isBuyNowLoading
                  ? t("voucher-redemption", "voucherDetail.redirectingToCart") ||
                    "Redirecting to cart..."
                  : t("voucher-redemption", "voucherDetail.addingToCart") || "Adding to cart...")}
            </p>
          </div>
        </div>
      )}

      <Breadcrumb
        items={[
          { label: t("voucher-redemption", "voucherPage.breadcrumb.home"), href: "/" },
          { label: t("voucher-redemption", "voucherPage.breadcrumb.vouchers"), href: "/vouchers" },
          { label: name || t("voucher-redemption", "voucherPage.breadcrumb.voucher") },
        ]}
      />

      <main className="page-main-container">
        {/* Main Voucher Section */}
        <div
          className={`
              grid grid-cols-1 lg:grid-cols-2
              gap-5 lg:gap-20 pb-16
              transition-opacity duration-200
              ${isSwitchingDenomination ? "opacity-70" : "opacity-100"}
            `}
        >
          {/* Left: Voucher Image */}
          <div className="relative md:sticky md:top-40 self-start">
            {/* Card wrapper: light bg that stretches, centers the card */}
            <div className="relative bg-[#F5F5F5] rounded-lg p-6 md:p-10 flex justify-center">
              {/* Wishlist (heart) button — positioned on the grey background top-right */}
              <button
                onClick={handleWishlistToggle}
                aria-label={
                  isInWishList
                    ? t("voucher-redemption", "voucherDetail.removeFromWishlist")
                    : t("voucher-redemption", "voucherDetail.addToWishlist")
                }
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white border border-gray-200 shadow flex items-center justify-center hover:brightness-105 transition z-10"
              >
                <Heart
                  className={`w-5 h-5 ${isInWishList ? "fill-[#A11450] text-[#A11450]" : "text-gray-600"}`}
                  aria-hidden="true"
                />
              </button>

              {/* Card: white panel with soft outer shadow and rounded corners */}
              <div className="relative w-full max-w-[280px] md:max-w-[360px] rounded-xl bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
                {/* Card content */}
                <div className="p-6 md:p-8 flex flex-col items-center">
                  {/* Inner white square with thin border (where the logo sits) */}
                  {voucherImageUrl ? (
                    <div className="relative w-full aspect-square bg-white border border-gray-200 rounded-md">
                      <Image
                        src={voucherImageUrl}
                        alt={name || "Voucher"}
                        fill
                        priority
                        sizes="(max-width: 768px) 280px, 360px"
                        className="object-contain"
                      />
                    </div>
                  ) : null}

                  {/* Label + big amount */}
                  {mrp && (
                    <>
                      <p className="mt-6 text-sm md:text-base text-gray-500 uppercase tracking-wide">
                        {t("voucher-redemption", "voucherDetail.voucherValue")}
                      </p>
                      <div className="mt-2 text-2xl md:text-4xl font-extrabold leading-none">
                        ₹{typeof mrp === "number" ? mrp.toLocaleString("en-IN") : mrp}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile: amount selection pills below image */}
            {!isProductUnavailable && (
              <div className="lg:hidden mt-4 px-5">
                <VoucherBrandPriceOptions voucherProduct={voucherProduct} currentUuid={uuid} />
              </div>
            )}
          </div>

          <div
            data-preview-interactive={isPreviewMode ? "" : undefined}
            className={`flex flex-col gap-3 px-5 md:px-0${
              isPreviewMode ? " relative z-[10002]" : ""
            }`}
          >
            {/* Desktop: Online / In-Store pills above product name */}
            <div className="hidden lg:block">
              <RedeemTypePills redeemType={voucherProduct.redeemType} />
            </div>

            <h1 className="text-2xl md:text-3xl font-semibold text-[#2D2D2D]">{name}</h1>
            {brandName ? (
              <p className="text-sm lg:text-base text-neutral-600 -mt-1">
                {t("product", "productDetails.brand") || "Brand"}: {brandName}
              </p>
            ) : null}

            <PdpPurchaseStatusMessage
              isUnavailable={isProductUnavailable}
              isOutOfStock={isOutOfStock}
              productType={ProductType.digital_voucher}
            />

            {!isProductUnavailable && (
              <div className="hidden lg:block mt-1">
                <VoucherBrandPriceOptions voucherProduct={voucherProduct} currentUuid={uuid} />
              </div>
            )}

            {/* Points + mobile "For use" pills */}
            {points && (
              <div className="flex items-start justify-between gap-4 mt-1">
                <div className="flex flex-col gap-1">
                  <span className="lg:hidden text-sm text-[#282828]">
                    {t("voucher-redemption", "voucherDetail.redeemFor")}
                  </span>
                  <div className="flex items-center gap-2">
                    <ActiveCurrencyIcon />
                    <span className="text-xl font-bold text-black">
                      {points.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="lg:hidden flex flex-col items-end gap-1">
                  <span className="text-sm text-[#282828]">
                    {t("voucher-redemption", "voucherDetail.forUse")}
                  </span>
                  <RedeemTypePills redeemType={voucherProduct.redeemType} />
                </div>
              </div>
            )}

            {!points && (
              <div className="lg:hidden flex flex-col items-end gap-1">
                <span className="text-sm text-[#282828]">
                  {t("voucher-redemption", "voucherDetail.forUse")}
                </span>
                <RedeemTypePills redeemType={voucherProduct.redeemType} />
              </div>
            )}

            {!isProductUnavailable && (
              <>
                <div data-preview-blocked={isPreviewMode ? "" : undefined} className="relative">
                  {isPreviewMode && (
                    <div className="absolute inset-0 z-10 cursor-not-allowed" aria-hidden="true" />
                  )}
                  <div className="text-sm text-gray-500 leading-6 my-1">
                    {t("common", "labels.quantity")}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      id="voucher-quantity-decrement"
                      className="size-6 bg-black text-white flex items-center justify-center rounded disabled:opacity-40"
                      onClick={decreaseQuantity}
                      disabled={quantity <= 1 || isOutOfStock}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-2 text-lg">{quantity}</span>
                    <button
                      id="voucher-quantity-increment"
                      className="size-6 bg-black text-white flex items-center justify-center rounded disabled:opacity-40"
                      onClick={increaseQuantity}
                      disabled={isOutOfStock}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div
                  data-preview-blocked={isPreviewMode ? "" : undefined}
                  className="relative flex gap-3 sm:gap-5 max-w-[450px] pt-4"
                >
                  {isPreviewMode && (
                    <div className="absolute inset-0 z-10 cursor-not-allowed" aria-hidden="true" />
                  )}
                  {isOutOfStock ? (
                    <Button
                      variant="outline"
                      className="flex-1 border-[#A11450] text-[#A11450] hover:bg-[#A11450] hover:text-white"
                      onClick={handleWishlistToggle}
                      disabled={isLoading}
                    >
                      {isInWishList
                        ? t("product", "productPage.removeFromWishlist")
                        : t("product", "productPage.addToWishlist")}
                    </Button>
                  ) : (
                    <>
                      <Button
                        id="voucher-add-to-cart-button"
                        variant="outline"
                        className="flex-1 border-[#A11450] text-[#A11450] bg-white hover:bg-[#A11450]/5"
                        onClick={() => handleCartToggle()}
                        disabled={isLoading}
                      >
                        {isInCart
                          ? t("voucher-redemption", "voucherDetail.removeFromCart")
                          : t("voucher-redemption", "voucherDetail.addToCart")}
                      </Button>

                      <Button
                        id="voucher-buy-now-button"
                        className="flex-1"
                        onClick={handleBuyNow}
                        disabled={isLoading}
                      >
                        {t("voucher-redemption", "voucherDetail.buyNow")}
                      </Button>
                    </>
                  )}
                </div>
              </>
            )}

            <VoucherHighlightsCarousel voucherDetails={voucherProduct} />

            {(voucherProduct?.shortDescription || voucherProduct?.longDescription) && (
              <div className="space-y-6 pt-6">
                {voucherProduct?.shortDescription && (
                  <div
                    className="prose max-w-none text-gray-800 text-justify prose-p:text-justify prose-li:text-justify"
                    dangerouslySetInnerHTML={{
                      __html: voucherProduct.shortDescription
                        .replace(/<p><strong>PRODUCT DESCRIPTION:<\/strong><\/p>/i, "")
                        .replace(/<p><strong>.*?DESCRIPTION.*?:<\/strong><\/p>/i, "")
                        .replace(/<h[1-6][^>]*>.*?DESCRIPTION.*?<\/h[1-6]>/i, "")
                        .trim(),
                    }}
                  />
                )}
                {voucherProduct?.longDescription && (
                  <div className="w-full">
                    <h3 className="text-base lg:text-xl font-semibold text-black">
                      {t("product", "productDetails.longDescription") || "Description"}
                    </h3>
                    <div
                      className="prose max-w-none text-gray-800 mt-2 text-justify prose-p:text-justify prose-li:text-justify prose-headings:text-gray-900 prose-p:text-gray-800 prose-ul:text-gray-800 prose-ol:text-gray-800 prose-li:text-gray-800"
                      dangerouslySetInnerHTML={{
                        __html: voucherProduct.longDescription
                          .replace(/<p><strong>PRODUCT DESCRIPTION:<\/strong><\/p>/i, "")
                          .replace(/<p><strong>.*?DESCRIPTION.*?:<\/strong><\/p>/i, "")
                          .replace(/<h[1-6][^>]*>.*?DESCRIPTION.*?<\/h[1-6]>/i, "")
                          .trim(),
                      }}
                    />
                  </div>
                )}
              </div>
            )}
            {/* Voucher Redemption Component */}
            <div className="pt-0 md:pt-8">
              <VoucherRedemptionComponent voucherProduct={voucherProduct} />
            </div>
          </div>
        </div>

        {/* Similar Vouchers */}
        <SimilarVouchersCarousel product={voucherProduct} />
      </main>
    </div>
  );
}
