"use client";

import React, { ReactElement, useState } from "react";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { Button } from "@/components/ui/button";
import {
  getCartPointsInfoQueryKey,
  getCartQueryKey,
  useGetCartPointsInfo,
} from "@/apis/lms/cartApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { cn, formatPoints } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useContent } from "@/Provider/ContentProvider";
import { useOrderStore } from "@/app/cart/orderStore";
import { useGetCustomerAddresses, useGetCustomerContacts } from "@/apis/lms/profileApis";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RiArrowDropDownLine } from "@remixicon/react";
import {
  DrawerContent,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import CheckVoucherRedemptionDialog from "@/app/cart/CheckVoucherRedemptionDialog";

interface OrderSummaryProps {
  showPayButton?: boolean;
  className?: string;
  cartProducts?: Product[];
  isLoading?: boolean;
  hasUnavailableCartItems?: boolean;
}

function OrderSummary({
  showPayButton,
  className,
  cartProducts = [],
  isLoading = false,
  hasUnavailableCartItems = false,
}: OrderSummaryProps): ReactElement {
  const { t } = useContent();
  const router = useRouter();
  const { shippingAddressId, shippingEmailId, shippingPhoneId, setCanAccessPayment } =
    useOrderStore();
  const { data: addressesData } = useGetCustomerAddresses();
  const { data: customerContacts, isFetching: isFetchingContacts } = useGetCustomerContacts();

  const { activeCurrency } = useActiveCurrency();
  const { data: pointsInfo, isFetching: isFetchingPointsInfo } = useGetCartPointsInfo({
    currencyType: activeCurrency,
  });

  const currencyLabel =
    activeCurrency === "EDGEMiles" ? t("common", "labels.miles") : t("common", "labels.points");

  const [showOutOfStockDialog, setShowOutOfStockDialog] = useState(false);
  const [showVoucherRedemptionDialog, setShowVoucherRedemptionDialog] = useState(false);
  const [orderDetailsDrawerOpen, setOrderDetailsDrawerOpen] = useState(false);

  const isMutatingCart = useIsMutating() > 0;
  const isRefetchingCart = useIsFetching({
    queryKey: getCartQueryKey({ currencyType: activeCurrency }),
  });
  const isRefetchingPointsInfo = useIsFetching({
    queryKey: getCartPointsInfoQueryKey({ currencyType: activeCurrency }),
  });

  const hasOutOfStockItems = cartProducts.some(
    (product) => product.lmsProductInfo && !product.lmsProductInfo.isInStock
  );

  const hasVouchers = cartProducts.some(
    (product) => product.productType === ProductType.digital_voucher
  );

  const proceedToPayment = () => {
    setCanAccessPayment(true);
    router.push("/payment");
  };

  const handleButtonClick = () => {
    if (hasUnavailableCartItems || hasOutOfStockItems) {
      setShowOutOfStockDialog(true);
      return;
    }
    if (hasVouchers) {
      setShowVoucherRedemptionDialog(true);
      return;
    }
    proceedToPayment();
  };

  // Require shipping address when cart has physical products
  const hasPhysicalProducts = cartProducts.some(
    (product) => product.productType === ProductType.physical
  );
  const addresses = addressesData || [];
  const hasValidShippingAddress =
    !hasPhysicalProducts || addresses.some((a) => a.addressIdentifier === shippingAddressId);

  const emails = customerContacts?.emails || [];
  const mobiles = customerContacts?.mobiles || [];

  const hasValidEmail = emails.some((e) => e.value === shippingEmailId);
  const hasValidPhone = mobiles.some((m) => m.value === shippingPhoneId);

  const isDisabled = !!(
    isLoading ||
    (isFetchingPointsInfo && !pointsInfo) ||
    isMutatingCart ||
    (isRefetchingCart && !pointsInfo) ||
    (isRefetchingPointsInfo && !pointsInfo) ||
    isFetchingContacts ||
    !pointsInfo ||
    pointsInfo.cartTotalPoints === 0 ||
    hasOutOfStockItems ||
    hasUnavailableCartItems ||
    !hasValidShippingAddress ||
    !hasValidEmail ||
    !hasValidPhone
  );

  return (
    <>
      {/* Desktop Order Summary - Hidden on mobile */}
      <div className={cn("hidden lg:flex flex-col gap-4 text-sm", className)}>
        <h2 className="text-base font-semibold">{t("cart", "orderSummary.title")}</h2>

        <div className="flex justify-between items-center">
          <span>{t("cart", "orderSummary.cartTotal")}</span>
          <div className="flex items-center gap-1 justify-end font-semibold">
            <ActiveCurrencyIcon size={20} /> {formatPoints(pointsInfo?.cartTotalPoints)}
          </div>
        </div>

        <div className="flex justify-between items-center pb-3 border-b border-dotted border-gray-200">
          <span>{t("cart", "orderSummary.deliveryCharge")}</span>
          <span className="text-green-500 font-semibold">{t("cart", "orderSummary.free")}</span>
        </div>

        <div className="flex justify-between items-center">
          <span>{t("cart", "orderSummary.orderTotal")}</span>
          <div className="flex items-center gap-1 justify-end font-semibold">
            <ActiveCurrencyIcon size={20} /> {formatPoints(pointsInfo?.cartTotalPoints)}
          </div>
        </div>

        {showPayButton && (
          <Button
            id="cart-proceed-button"
            className="w-full h-14 text-lg"
            size="icon-lg"
            onClick={handleButtonClick}
            disabled={isDisabled}
          >
            {t("cart", "orderSummary.proceed")}
          </Button>
        )}
      </div>

      {/* Mobile Bottom Bar */}
      {showPayButton && (
        <DrawerRoot open={orderDetailsDrawerOpen} onOpenChange={setOrderDetailsDrawerOpen}>
          <div className="fixed bottom-0 left-0 right-0 md:hidden bg-white border-t border-gray-200 px-5 py-3 flex items-center justify-between z-10">
            <div>
              <p className="text-xs text-[#6E6E6E] pb-1">
                {t("cart", "orderSummary.mobile.totalCartValue")}
              </p>
              <DrawerTrigger asChild>
                <button className="flex items-center gap-1 cursor-pointer">
                  <ActiveCurrencyIcon size={20} />
                  <p className="font-bold text-md md:text-lg flex items-center gap-0">
                    {formatPoints(pointsInfo?.cartTotalPoints)}
                  </p>
                  <RiArrowDropDownLine size={24} className="text-gray-600" />
                </button>
              </DrawerTrigger>
            </div>
            <Button
              size="default"
              className="text-sm h-12 w-38"
              id="cart-proceed-button-mobile"
              onClick={handleButtonClick}
              disabled={isDisabled}
            >
              {t("cart", "orderSummary.proceed")}
            </Button>
          </div>

          {/* Order Details Drawer */}
          <DrawerContent className="bg-white p-0">
            <DrawerHeader className="flex-row p-5 -mt-4 items-center justify-between">
              <DrawerTitle className="text-xl font-bold leading-7">
                {t("cart", "orderSummary.title")}
              </DrawerTitle>
            </DrawerHeader>

            <div className="px-5 pb-6 space-y-4">
              {/* Cart Total */}
              <div className="flex justify-between items-center">
                <span className="text-base text-gray-600">
                  {t("cart", "orderSummary.cartTotal")}
                </span>
                <span className="font-bold text-base">
                  {formatPoints(pointsInfo?.cartTotalPoints)} {currencyLabel}
                </span>
              </div>

              {/* Points Used */}
              <div className="flex justify-between items-center">
                <span className="text-base text-gray-600">
                  {t("cart", "orderSummary.pointsUsed", { currency: currencyLabel })}
                </span>
                <span className="font-bold text-base text-green-600">0</span>
              </div>

              {/* Delivery Charge */}
              <div className="flex justify-between items-center">
                <span className="text-base text-gray-600">
                  {t("cart", "orderSummary.deliveryCharge")}
                </span>
                <span className="font-bold text-base text-green-600">
                  {t("cart", "orderSummary.free")}
                </span>
              </div>

              {/* Separator */}
              <div className="border-t border-gray-200" />

              {/* Order Total */}
              <div className="flex justify-between items-center">
                <span className="text-lg font-semibold">
                  {t("cart", "orderSummary.orderTotal")}
                </span>
                <span className="text-lg font-bold">
                  {formatPoints(pointsInfo?.cartTotalPoints)} {currencyLabel}
                </span>
              </div>
            </div>
          </DrawerContent>
        </DrawerRoot>
      )}

      {/* Out of Stock Dialog - shown when user tries to proceed with out-of-stock items */}
      <Dialog open={showOutOfStockDialog} onOpenChange={setShowOutOfStockDialog}>
        <DialogHeader>
          <DialogTitle>{t("cart", "cartItem.outOfStock")}</DialogTitle>
          <DialogDescription>{t("cart", "orderSummary.outOfStockCannotProceed")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => setShowOutOfStockDialog(false)}>
            {t("common", "buttons.close")}
          </Button>
        </DialogFooter>
      </Dialog>

      <CheckVoucherRedemptionDialog
        open={showVoucherRedemptionDialog}
        onOpenChange={setShowVoucherRedemptionDialog}
        products={cartProducts}
        onContinue={proceedToPayment}
      />
    </>
  );
}

export default OrderSummary;
