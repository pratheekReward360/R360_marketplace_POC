"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "@/components/ImageWithFallback";
import { useGetCart } from "@/apis/lms/cartApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import CartItemComponent from "@/app/cart/CartItemComponent";
import { DsSkeleton } from "@am92/react-design-system";
import RemoveFromCartDialog from "@/app/cart/RemoveFromCartDialog";
import UnavailableCartItemDialog, {
  createMissingCartProduct,
  getUnavailableCartItems,
} from "@/app/cart/UnavailableCartItemDialog";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import AddressSection from "@/app/cart/AddressSection";
import VoucherDeliverySection from "@/app/cart/VoucherDeliverySection";
import OrderSummary from "@/app/cart/OrderSummary";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useContent } from "@/Provider/ContentProvider";
import { Button } from "@/components/ui/button";
import { properPath } from "@/lib/pathUtils";
import { useAuthStore } from "@/app/(login)/authStore";

const CartPage = () => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const { isLoggingIn } = useAuthStore();

  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const [itemToRemove, setItemToRemove] = useState<Product | undefined>(undefined);
  const [handledUnavailableIds, setHandledUnavailableIds] = useState<Set<string>>(new Set());

  const {
    data: cart,
    isFetching: isFetchingCart,
    isLoading: isLoadingCart,
  } = useGetCart({
    currencyType: activeCurrency,
  });

  const {
    data: products,
    isFetching: isFetchingItems,
    isLoading: isLoadingItems,
  } = useGetProductsByIds(cart ? Array.from(cart.keys()) : []);

  const unavailableCartItems = useMemo(
    () => getUnavailableCartItems(cart, products),
    [cart, products]
  );

  const pendingUnavailableItem = unavailableCartItems.find(
    (item) => !handledUnavailableIds.has(item.cartItem.productID)
  );

  const activeCartProducts = useMemo(() => {
    if (!cart || cart.size === 0) return [];
    const productsById = new Map((products || []).map((product) => [product.productId, product]));
    const displayProducts: Product[] = [];
    for (const [productId, cartItem] of cart) {
      const product = productsById.get(productId);
      displayProducts.push(product ?? createMissingCartProduct(cartItem));
    }
    return displayProducts;
  }, [cart, products]);

  const shouldShowSkeleton =
    isLoggingIn ||
    isFetchingCart ||
    isLoadingCart ||
    (cart?.size ? isFetchingItems || isLoadingItems : false);

  if (shouldShowSkeleton) {
    return (
      <div>
        <Breadcrumb
          items={[
            { label: t("cart", "breadcrumb.home"), href: "/" },
            { label: t("cart", "breadcrumb.cart") },
          ]}
        />
        <main className="page-main-container max-w-7xl px-5 py-3 md:px-0 md:py-0">
          <div className="grid lg:grid-cols-3 gap-6 md:gap-8">
            {/* Left column - Address, VoucherDelivery, Items */}
            <div className="lg:col-span-2 space-y-4 md:space-y-6">
              {/* Address Section Skeleton - matches AddressSection layout */}
              <div className="py-3">
                <div className="relative rounded bg-[#F9F9F9] p-4">
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: 80, height: 12, mb: 1.5 }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "40%", height: 18, mb: 2 }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "100%", height: 14, mb: 1 }}
                  />
                  <DsSkeleton variant="text" animation="wave" sx={{ width: "80%", height: 14 }} />
                </div>
              </div>

              {/* Voucher Delivery Section Skeleton */}
              <div className="pb-4 md:pb-7">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{ width: 180, height: 24, mb: 3 }}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: 100, height: 16, mb: 1 }}
                    />
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{ width: "100%", height: 44, borderRadius: 1.5 }}
                    />
                  </div>
                  <div>
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: 100, height: 16, mb: 1 }}
                    />
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{ width: "100%", height: 44, borderRadius: 1.5 }}
                    />
                  </div>
                </div>
              </div>

              {/* Items Title Skeleton */}
              <DsSkeleton variant="text" animation="wave" sx={{ width: 120, height: 22, mb: 3 }} />

              {/* Cart Items Skeleton - matches CartItem layout */}
              <div className="space-y-6 pb-12 lg:pb-0">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="flex gap-3 md:gap-4">
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{
                        width: 96,
                        height: 96,
                        minWidth: 96,
                        borderRadius: 1.5,
                        flexShrink: 0,
                      }}
                    />
                    <div className="flex-1 min-w-0 space-y-2">
                      <DsSkeleton
                        variant="text"
                        animation="wave"
                        sx={{ width: "85%", height: 18 }}
                      />
                      <DsSkeleton
                        variant="text"
                        animation="wave"
                        sx={{ width: "50%", height: 16 }}
                      />
                      <div className="flex items-center gap-2 pt-1">
                        <DsSkeleton
                          variant="rectangular"
                          animation="wave"
                          sx={{ width: 100, height: 36, borderRadius: 1 }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right column - Order Summary Skeleton (hidden on mobile, shown as bottom bar) */}
            <div className="hidden lg:flex flex-col gap-4">
              <DsSkeleton variant="text" animation="wave" sx={{ width: 140, height: 22 }} />
              <div className="flex justify-between">
                <DsSkeleton variant="text" animation="wave" sx={{ width: 80, height: 16 }} />
                <DsSkeleton variant="text" animation="wave" sx={{ width: 60, height: 18 }} />
              </div>
              <div className="flex justify-between pb-3 border-b border-dotted border-gray-200">
                <DsSkeleton variant="text" animation="wave" sx={{ width: 100, height: 16 }} />
                <DsSkeleton variant="text" animation="wave" sx={{ width: 50, height: 16 }} />
              </div>
              <div className="flex justify-between">
                <DsSkeleton variant="text" animation="wave" sx={{ width: 90, height: 16 }} />
                <DsSkeleton variant="text" animation="wave" sx={{ width: 70, height: 18 }} />
              </div>
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "100%", height: 56, borderRadius: 1.5 }}
              />
            </div>

            {/* Mobile bottom bar skeleton */}
            <div className="fixed bottom-0 left-0 right-0 md:hidden bg-white border-t border-gray-200 px-5 py-3 flex items-center justify-between z-10">
              <div>
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{ width: 80, height: 12, mb: 0.5 }}
                />
                <DsSkeleton variant="text" animation="wave" sx={{ width: 100, height: 22 }} />
              </div>
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: 120, height: 48, borderRadius: 1 }}
              />
            </div>
            <div className="h-20 md:hidden" aria-hidden />
          </div>
        </main>
      </div>
    );
  }

  const isCartEmpty = !cart || cart.size === 0;

  const hasPhysicalProducts = activeCartProducts.some(
    (product) => product.productType === ProductType.physical && !!product.uuid
  );

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("cart", "breadcrumb.home"), href: "/" },
          { label: t("cart", "breadcrumb.cart") },
        ]}
      />

      <main className="page-main-container max-w-7xl px-5 py-3 md:px-0 md:py-0">
        {isCartEmpty ? (
          /* Empty Cart State */
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center py-12">
            {/* Illustration */}
            <div className="relative mb-8 flex items-center justify-center">
              <Image
                src={properPath("/assets/empty-cart-illustration.png")}
                alt={t("cart", "emptyCart.imageAlt")}
                width={200}
                height={200}
                className="w-40 h-40 md:w-48 md:h-48 object-contain"
              />
            </div>

            {/* Title */}
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
              {t("cart", "emptyCart.title")}
            </h1>

            {/* Description */}
            <p className="text-gray-500 mb-8 max-w-md text-base md:text-lg">
              {t("cart", "emptyCart.description")}
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md px-4">
              <Button
                variant="outline"
                asChild
                className="flex-1 border border-gray-300 bg-white text-[#A11450] hover:bg-gray-50 font-medium text-base py-3"
              >
                <Link href="/store">{t("cart", "emptyCart.continueShopping")}</Link>
              </Button>
              <Button
                asChild
                className="flex-1 bg-[#A11450] hover:bg-[#8a1647] text-white font-medium text-base py-3"
              >
                <Link href="/wishlist">{t("cart", "emptyCart.addFromWishlist")}</Link>
              </Button>
            </div>
          </div>
        ) : (
          /* Cart with Items */
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Left column - Cart Items */}
            <div className="lg:col-span-2">
              {/* Delivery Details Section - Show address if there are physical products */}
              {hasPhysicalProducts && (
                <div>
                  <AddressSection />
                </div>
              )}

              <div className="pb-4 md:pb-11">
                <VoucherDeliverySection />
              </div>

              {/* Item Details */}
              <div className="pb-12 lg:pb-0">
                <h2 className="font-bold text-md md:text-lg">{t("cart", "Items Details")}</h2>

                {activeCartProducts.map((it) => {
                  if (!cart?.has(it.productId)) return null;

                  const cartInfo = cart!.get(it.productId)!;
                  const isProductUnavailable = !it.uuid;

                  return (
                    <CartItemComponent
                      key={it.productId}
                      cartItem={cartInfo}
                      product={it}
                      isProductUnavailable={isProductUnavailable}
                      onClickRemove={() => {
                        setItemToRemove(it);
                        setShowRemoveDialog(true);
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Right column - Order Summary */}
            <OrderSummary
              showPayButton
              cartProducts={activeCartProducts}
              hasUnavailableCartItems={unavailableCartItems.length > 0}
            />
          </div>
        )}

        {/* Remove Item Dialog */}
        <RemoveFromCartDialog
          open={showRemoveDialog && !!itemToRemove}
          onOpenChange={setShowRemoveDialog}
          product={itemToRemove}
          cartItem={itemToRemove && cart!.get(itemToRemove.productId)!}
          onSuccess={() => {
            setItemToRemove(undefined);
          }}
        />

        {/* Unavailable Cart Item Dialog */}
        {pendingUnavailableItem && (
          <UnavailableCartItemDialog
            key={pendingUnavailableItem.cartItem.productID}
            item={pendingUnavailableItem}
            onRemoved={() => {
              setHandledUnavailableIds((prev) => {
                const next = new Set(prev);
                next.add(pendingUnavailableItem.cartItem.productID);
                return next;
              });
            }}
          />
        )}
      </main>
    </div>
  );
};

export default CartPage;
