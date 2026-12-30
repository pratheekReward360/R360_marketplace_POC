"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Heart, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import ProductHighlightsCarousel from "@/components/ProductHighlightsCarousel";
import ProductDetailsSections from "@/components/ProductDetailsSections";
import SimilarProductsCarousel from "@/components/SimilarProductsCarousel";
import ProductVariantOptions from "@/components/ProductVariantOptions";
import "rc-slider/assets/index.css";
import { useGetProductDetails } from "@/apis/cms/cmsApis";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useGetWishList, useToggleWishListItem } from "@/apis/lms/wishlistApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import useDebounce from "@/hooks/useDebounce";
import { useGetCart, useToggleCartItem, useUpdateCartItem } from "@/apis/lms/cartApis";
import DeliveryInfo from "@/app/store/[category]/[uuid]/[slug]/DeliveryInfo";
import { useAuthStore } from "@/app/(login)/authStore";

import useEmblaCarousel from "embla-carousel-react";
import Image from "@/components/ImageWithFallback";
import { ProductType } from "@/common/cmsEntities/productEntities";
import ProductImagePopover from "./imageZoomPopOver";
import { titleCase } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { toast } from "@/lib/toast";
import Spinner from "@/components/Spinner";
import NotFoundView from "@/components/NotFoundView";
import {
  trackAddToCart,
  trackAddToWishlist,
  trackPdpQuantityChanged,
  trackProductViewed,
  trackRemoveFromCart,
  trackRemoveFromWishlist,
} from "@/lib/analytics/events";
import { transformApiMessage } from "@/lib/messageTransformer";
import { mediaHighestQualityUrl, unwrapEntity, unwrapRelation } from "@/lib/cms/strapiAdapter";
import { navigateApp } from "@/lib/pathUtils";
import PreviewModeOverlay from "@/components/PreviewModeOverlay";
import { usePreviewMode } from "@/hooks/usePreviewMode";
import PdpPurchaseStatusMessage from "@/components/PdpPurchaseStatusMessage";
import {
  cannotPurchaseProduct,
  isCatalogProductOutOfStock,
  isCatalogProductUnavailable,
} from "@/lib/productAvailability";

export default function ProductPage() {
  const { t } = useContent();
  const params = useParams();
  const isPreviewMode = usePreviewMode();
  const uuid = params?.uuid as string;
  const categorySlug = params?.category as string;
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [emblaMainRef, emblaMainApi] = useEmblaCarousel();
  const [emblaThumbsRef, emblaThumbsApi] = useEmblaCarousel({
    containScroll: "keepSnaps",
    dragFree: true,
  });

  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();
  const { isLoggedIn } = useAuthStore();

  const {
    data: pdpProduct,
    isFetching: loading,
    error,
  } = useGetProductDetails({
    productType: ProductType.physical,
    uuid,
    preview: isPreviewMode,
  });

  const [quantity, setQuantity] = useState(1);
  const [isBuyNowLoading, setIsBuyNowLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");

  const { data: wishList } = useGetWishList({ currencyType: activeCurrency });
  const { mutateAsync: toggleWishlistItem, isPending: isWishlistLoading } = useToggleWishListItem();

  const { data: cart } = useGetCart({ currencyType: activeCurrency });
  const { mutateAsync: toggleCartItem, isPending: isCartLoading } = useToggleCartItem();
  const { mutateAsync: updateCartItem } = useUpdateCartItem();

  const productId = pdpProduct?.productId || "";
  const isInWishList = !!wishList?.has(productId);
  const isInCart = !!cart?.has(productId);
  const cartItem = cart?.get(productId);
  const debouncedQuantity = useDebounce(quantity, 300);
  const skipNextCartUpdateRef = React.useRef(false);
  const isProductUnavailable = isCatalogProductUnavailable(pdpProduct);
  const isOutOfStock = isCatalogProductOutOfStock(pdpProduct);
  const cannotPurchase = cannotPurchaseProduct(pdpProduct);

  const primaryImageUrl = mediaHighestQualityUrl(pdpProduct?.primaryImage);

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
      !pdpProduct ||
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
            productImage: primaryImageUrl,
            autoCloseMs: 3000,
          });
        } else if (debouncedQuantity < cartItem.quantity) {
          toast.success(t("cart", "cartItem.quantityDecreased"), {
            display: "toast",
            description: t("cart", "cartItem.quantityDecreasedDescription"),
            productImage: primaryImageUrl,
            autoCloseMs: 3000,
          });
        }
      })
      .catch((error: any) => {
        if (!error?._isToastShown) {
          const msg = error?.response?.data?.statusDesc;
          const itemType =
            pdpProduct?.productType === ProductType.digital_voucher ? "voucher" : "product";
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
    pdpProduct,
    productId,
    activeCurrency,
    updateCartItem,
    t,
    isPreviewMode,
    cannotPurchase,
  ]);
  const didViewRef = React.useRef(false);

  const scrollTo = useCallback(
    (index: number) => {
      if (!emblaMainApi || !emblaThumbsApi) return;
      emblaMainApi.scrollTo(index);
    },
    [emblaMainApi, emblaThumbsApi]
  );

  const scrollPrev = useCallback(() => {
    if (emblaMainApi) emblaMainApi.scrollPrev();
  }, [emblaMainApi]);

  const scrollNext = useCallback(() => {
    if (emblaMainApi) emblaMainApi.scrollNext();
  }, [emblaMainApi]);

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  useEffect(() => {
    if (!emblaMainApi) return;

    const onSelect = () => {
      setCanScrollPrev(emblaMainApi.canScrollPrev());
      setCanScrollNext(emblaMainApi.canScrollNext());
    };

    emblaMainApi.on("select", onSelect);
    emblaMainApi.on("reInit", onSelect);

    // Initial check
    onSelect();

    return () => {
      emblaMainApi.off("select", onSelect);
      emblaMainApi.off("reInit", onSelect);
    };
  }, [emblaMainApi]);

  useEffect(() => {
    if (!emblaMainApi || !emblaThumbsApi) return;

    const onSelect = () => {
      setSelectedIndex(emblaMainApi.selectedScrollSnap());
      emblaThumbsApi.scrollTo(emblaMainApi.selectedScrollSnap());
    };

    emblaMainApi.on("select", onSelect);
    onSelect();
  }, [emblaMainApi, emblaThumbsApi]);

  const decreaseQuantity = () =>
    setQuantity((q) => {
      const next = Math.max(1, q - 1);
      if (pdpProduct && next !== q) {
        trackPdpQuantityChanged({
          currencyType: activeCurrency,
          old_quantity: q,
          new_quantity: next,
          source: "product_pdp",
          product: pdpProduct,
        });
      }
      return next;
    });
  const increaseQuantity = () =>
    setQuantity((q) => {
      const next = q + 1;
      if (pdpProduct) {
        trackPdpQuantityChanged({
          currencyType: activeCurrency,
          old_quantity: q,
          new_quantity: next,
          source: "product_pdp",
          product: pdpProduct,
        });
      }
      return next;
    });

  const handleCartToggle = async (skipLoadingMessage = false) => {
    if (!pdpProduct || isCartLoading || cannotPurchase) return;

    if (!skipLoadingMessage) {
      setLoadingMessage(
        isInCart
          ? t("common", "messages.removingFromCart") || "Removing from cart..."
          : t("common", "messages.addingToCart") || "Adding to cart..."
      );
    }

    try {
      const updated = await toggleCartItem({
        currencyType: activeCurrency,
        productId: pdpProduct.productId,
        cartItemId: cart?.get(productId)?.cartItemId,
        quantity: quantity,
        productType: pdpProduct.productType as ProductType,
      });

      // Only show toast if the action was successful (updated is truthy)
      if (!updated) return;

      const existingQty = cart?.get(productId)?.quantity;
      const cartCount = cart ? cart.size : 0;
      if (isInCart && updated) {
        trackRemoveFromCart({
          currencyType: activeCurrency,
          quantity: existingQty,
          source: "product_pdp",
          product: pdpProduct,
        });
        toast.success(t("common", "messages.removedFromCart"), {
          display: "toast",
          productImage: primaryImageUrl,
        });
        if (quantity > 1) setQuantity(1);
      } else {
        trackAddToCart({
          currencyType: activeCurrency,
          quantity,
          source: "product_pdp",
          product: pdpProduct,
        });
        toast.success(t("common", "messages.addedToCart"), {
          productImage: primaryImageUrl,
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
          pdpProduct?.productType === ProductType.digital_voucher ? "voucher" : "product";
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
    if (!pdpProduct) return;

    const productId = pdpProduct.productId;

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
          source: "product_pdp",
          product: pdpProduct,
        });
        toast.success(t("common", "messages.addedToWishlist"), {
          productImage: primaryImageUrl,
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
          source: "product_pdp",
          product: pdpProduct,
        });
        toast.success(t("common", "messages.removedFromWishlist"), {
          display: "toast",
          productImage: primaryImageUrl,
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

  // Product view (once when loaded)
  useEffect(() => {
    if (isPreviewMode) return;
    if (!pdpProduct) return;
    if (didViewRef.current) return;
    didViewRef.current = true;

    trackProductViewed({
      currencyType: activeCurrency,
      quantity,
      source: "product_pdp",
      product: pdpProduct,
    });
  }, [activeCurrency, pdpProduct, quantity, isPreviewMode]);

  const wrapPreview = (content: React.ReactNode) =>
    isPreviewMode ? <PreviewModeOverlay>{content}</PreviewModeOverlay> : content;

  const handleBuyNow = async () => {
    if (!pdpProduct || isBuyNowLoading || isCartLoading || cannotPurchase) return;

    setIsBuyNowLoading(true);
    setLoadingMessage(t("common", "messages.redirectingToCart") || "Redirecting to cart...");

    try {
      // If user is not logged in, show login prompt and return early (don't redirect)
      if (!isLoggedIn) {
        if (!isInCart) {
          setLoadingMessage(t("common", "messages.addingToCart") || "Adding to cart...");
          await handleCartToggle(true);
        }
        return;
      }

      // User is logged in, proceed with adding to cart and redirecting
      if (!isInCart) {
        setLoadingMessage(t("common", "messages.addingToCart") || "Adding to cart...");
        await handleCartToggle(true);
      }

      router.push("/cart");
    } finally {
      setIsBuyNowLoading(false);
      setLoadingMessage("");
    }
  };

  // Attempt to pull additional gallery images if present (supports multiple possible field names).
  let rawGallery: any[] = [];
  if (pdpProduct && typeof pdpProduct === "object") {
    const sources = ["gallery", "images", "imageGallery", "media"] as const;
    for (const key of sources) {
      const candidate = (pdpProduct as any)?.[key];
      const normalized = unwrapRelation(candidate);
      if (normalized.length > 0) {
        rawGallery = normalized;
        break;
      }
    }
  }

  const galleryImages: string[] = (rawGallery || [])
    .map((img: any) => mediaHighestQualityUrl(img) || null)
    .filter((u: string | null): u is string => !!u);

  // Build final images array (unique, no falsy values)
  const productImages = Array.from(
    new Set(galleryImages.length ? galleryImages : primaryImageUrl ? [primaryImageUrl] : [])
  );

  const name = pdpProduct?.displayName ?? pdpProduct?.name;
  const brandName = unwrapEntity<any>(unwrapRelation((pdpProduct as any)?.brands)[0])?.name?.trim();
  const { productCurrencies } = pdpProduct?.lmsProductInfo || {};
  const points = productCurrencies?.[activeCurrency]?.productCurrencyValue;

  if (loading) {
    return wrapPreview(
      <div>
        <Breadcrumb
          items={[
            { label: t("common", "labels.home"), href: "/" },
            {
              label: t("store", "breadcrumb.store"),
              href: "/store",
            },
            {
              label: titleCase(categorySlug || "Category", "-"),
              href: `/store/${params?.category}`,
            },
            { label: t("product", "productPage.productDetails") },
          ]}
        />
        <main className="page-main-container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-20">
            {/* Left: Image Carousel Skeleton */}
            <div className="relative md:sticky md:top-40 self-start">
              <div className="bg-[#F5F5F5] rounded shadow-sm relative">
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "100%",
                    height: { xs: "320px", md: "400px" },
                    borderRadius: "4px",
                  }}
                />
                {/* Thumbnails Skeleton */}
                <div className="hidden md:block overflow-hidden mt-6">
                  <div className="flex gap-2 justify-center">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <DsSkeleton
                        key={index}
                        variant="rectangular"
                        animation="wave"
                        sx={{
                          width: "80px",
                          height: "80px",
                          borderRadius: "4px",
                        }}
                      />
                    ))}
                  </div>
                </div>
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
              <div className="flex gap-5 max-w-[400px] md:mx-0 pt-5">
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
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: "200px",
                  borderRadius: "4px",
                  mt: 4,
                }}
              />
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

  if (isNotFoundError || !pdpProduct) {
    return wrapPreview(
      <NotFoundView
        title={t("product", "productPage.notFound")}
        description={t("product", "productPage.notFoundDescription")}
        listingHref={categorySlug ? `/store/${categorySlug}` : "/store"}
        listingLabel={t("product", "productPage.backToListing")}
      />
    );
  }

  if (error) {
    return wrapPreview(
      <div className="flex items-center justify-center min-h-screen text-red-600">
        {(error as any)?.response?.data?.error || t("product", "productPage.error")}
      </div>
    );
  }

  // Embla Carousel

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
                  ? t("common", "messages.redirectingToCart") || "Redirecting to cart..."
                  : t("common", "messages.addingToCart") || "Adding to cart...")}
            </p>
          </div>
        </div>
      )}

      <Breadcrumb
        items={[
          { label: t("common", "labels.home"), href: "/" },
          { label: t("store", "breadcrumb.store"), href: "/store" },
          { label: titleCase(categorySlug || "Category", "-"), href: `/store/${params?.category}` },
          { label: name || t("product", "productPage.productDetails") },
        ]}
      />

      <main className="page-main-container">
        {/* Main Product Section */}
        <div
          className="
              grid grid-cols-1 lg:grid-cols-2
              gap-5 lg:gap-20
            "
        >
          {/* Left: Embla Carousel with Thumbnails */}
          <div className="relative md:sticky md:top-40 self-start">
            <div className="bg-[#F5F5F5] rounded shadow-sm relative">
              {/* Main Carousel */}
              {productImages.length > 0 ? (
                <div className="overflow-hidden" ref={emblaMainRef}>
                  <div className="flex">
                    {productImages.map((src, index) => (
                      <div key={index} className="flex-[0_0_100%] flex justify-center items-center">
                        <ProductImagePopover
                          thumbnailSrc={src}
                          largeSrc={src}
                          alt={`${name || t("product", "productPage.productImage", { index: index + 1 })} - Image ${index + 1}`}
                        >
                          <div
                            className="cursor-zoom-in aspect-square w-full max-w-[320px] flex items-center justify-center"
                            style={{ backgroundColor: "#F5F5F5" }}
                          >
                            <div
                              className="relative w-full h-full"
                              style={{ mixBlendMode: "multiply" }}
                            >
                              <Image
                                src={src}
                                alt={t("product", "productPage.productImage", { index: index + 1 })}
                                fill
                                priority={index === 0}
                                sizes="(max-width: 768px) 90vw, 320px"
                                className="object-contain"
                              />
                            </div>
                          </div>
                        </ProductImagePopover>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="aspect-square w-full max-w-[320px] flex items-center justify-center bg-[#F5F5F5]">
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: "100%",
                      height: "100%",
                    }}
                  />
                </div>
              )}

              {/* Navigation Arrows */}
              <button
                className={`absolute top-1/2 left-2 transform -translate-y-1/2 w-10 h-10 flex items-center justify-center transition-opacity duration-200 ${
                  canScrollPrev ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
                onClick={scrollPrev}
                aria-label={t("product", "productPage.previous")}
              >
                <ChevronLeft className="h-8 w-8 text-gray-700" strokeWidth={1.5} />
              </button>

              <button
                className={`absolute top-1/2 right-2 transform -translate-y-1/2 w-10 h-10 flex items-center justify-center transition-opacity duration-200 ${
                  canScrollNext ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
                onClick={scrollNext}
                aria-label={t("product", "productPage.next")}
              >
                <ChevronRight className="h-8 w-8 text-gray-700" strokeWidth={1.5} />
              </button>

              {/* Wishlist Button */}
              <button
                onClick={handleWishlistToggle}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/80 hover:bg-white transition-colors shadow-sm"
                aria-label={
                  isInWishList
                    ? t("product", "productPage.removeFromWishlist")
                    : t("product", "productPage.addToWishlist")
                }
              >
                <Heart
                  className={`w-5 h-5 ${
                    isInWishList ? "fill-[#A11450] text-[#A11450]" : "text-gray-600"
                  }`}
                />
              </button>
            </div>

            {/* Thumbnails for desktop - only if more than one image */}
            {productImages.length > 1 && (
              <div className="hidden md:block overflow-hidden mt-6" ref={emblaThumbsRef}>
                <div className="flex gap-2 justify-center">
                  {productImages.map((src, index) => (
                    <div
                      key={index}
                      className={`flex-[0_0_auto] border-2 rounded-md overflow-hidden transition ${
                        index === selectedIndex
                          ? "border-black"
                          : "border-transparent hover:border-gray-300"
                      }`}
                    >
                      <button onClick={() => scrollTo(index)} className="w-full h-full">
                        <Image
                          src={src}
                          alt={t("product", "productPage.thumb", { index: index + 1 })}
                          width={80}
                          height={80}
                          className="object-contain mix-blend-multiply"
                        />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dots for mobile - only if more than one image */}
            {productImages.length > 1 && (
              <div className="md:hidden flex justify-center mt-4">
                <div className="flex gap-2 items-center">
                  {productImages.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => scrollTo(index)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        index === selectedIndex ? "bg-black w-4" : "bg-gray-300"
                      }`}
                      aria-label={t("product", "productPage.goToSlide", { index: index + 1 })}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            data-preview-interactive={isPreviewMode ? "" : undefined}
            className={`flex flex-col gap-4 md:gap-5 px-5 pt-5 pb-5 md:px-0 md:pt-0 md:pb-0${
              isPreviewMode ? " relative z-[10002]" : ""
            }`}
          >
            <h1 className="pdp-product-title">{name}</h1>
            {brandName ? (
              <p className="text-sm lg:text-base text-neutral-600 -mt-2">
                {t("product", "productDetails.brand") || "Brand"}: {brandName}
              </p>
            ) : null}

            <PdpPurchaseStatusMessage
              isUnavailable={isProductUnavailable}
              isOutOfStock={isOutOfStock}
            />

            {/* Price */}
            {points && (
              <div className="flex items-center gap-2">
                <ActiveCurrencyIcon />
                <span className="text-xl font-bold text-black">
                  {points.toLocaleString("en-IN")}
                </span>
              </div>
            )}

            {/* Variants (Color / Size / Storage) */}
            <ProductVariantOptions
              productDetails={pdpProduct as any}
              categorySlug={categorySlug}
              currentUuid={uuid}
            />

            {!isProductUnavailable && (
              <>
                <div data-preview-blocked={isPreviewMode ? "" : undefined} className="relative">
                  {isPreviewMode && (
                    <div className="absolute inset-0 z-10 cursor-not-allowed" aria-hidden="true" />
                  )}
                  <div className="font-semibold leading-6 pb-2">
                    {t("product", "productPage.quantity")}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      id="product-quantity-decrement"
                      className="size-6 bg-black text-white flex items-center justify-center rounded disabled:opacity-40"
                      onClick={decreaseQuantity}
                      disabled={quantity <= 1 || isOutOfStock}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-2 text-lg">{quantity}</span>
                    <button
                      id="product-quantity-increment"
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
                  className="relative flex gap-5 max-w-[400px] md:mx-0"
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
                        id="product-add-to-cart-button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => handleCartToggle()}
                        disabled={isLoading}
                      >
                        {isInCart
                          ? t("product", "productPage.removeFromCart")
                          : t("product", "productPage.addToCart")}
                      </Button>

                      <Button
                        id="product-buy-now-button"
                        className="flex-1"
                        onClick={handleBuyNow}
                        disabled={isLoading}
                      >
                        {t("product", "productPage.buyNow")}
                      </Button>
                    </>
                  )}
                </div>

                <DeliveryInfo
                  vendor={pdpProduct.lmsProductInfo.vendorId}
                  productDetails={pdpProduct as any}
                />
              </>
            )}

            {/* Highlights (delivery + attributes in one row) */}
            <ProductHighlightsCarousel productDetails={pdpProduct as any} />

            {/* Product Details (all sections at once) */}
            <ProductDetailsSections
              productDetails={pdpProduct as any}
              specifications={pdpProduct.specifications_json}
            />
          </div>
        </div>

        {/* Similar Products */}
        <SimilarProductsCarousel category={categorySlug} product={pdpProduct} />
      </main>
    </div>
  );
}
