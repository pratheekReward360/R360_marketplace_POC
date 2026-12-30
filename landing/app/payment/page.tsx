"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import PaymentOrderSummary from "@/app/payment/PaymentOrderSummary";
import RedeemPoints from "@/app/payment/RedeemPoints";
import RedirectModal from "@/app/payment/RedirectModal";
import ProcessingOrderModal from "@/app/payment/ProcessingOrderModal";
import { fetchCartPointsInfo, useGetCart, useGetCartPointsInfo } from "@/apis/lms/cartApis";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { AxiosError } from "axios";
import { DsSkeleton } from "@am92/react-design-system";
import { LmsErrorResponse } from "@/apis/lms/entities";
import { useInitiateOrder } from "@/apis/lms/orderApis";
import { useOrderStore } from "@/app/cart/orderStore";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useRouter } from "next/navigation";
import { useContent } from "@/Provider/ContentProvider";
import { transformApiMessage } from "@/lib/messageTransformer";
import { ProductType } from "@/common/cmsEntities/productEntities";
import {
  trackOrderInitiated,
  trackOrderInitiateFailed,
  trackPaymentRedirectedToGateway,
  trackRedeemPointsFailed,
  trackRedeemPointsStarted,
} from "@/lib/analytics/events";
import useAxios from "@/apis/lms/useAxios";
import { useRazorpay } from "@/hooks/useRazorpay";
import { navigateApp } from "@/lib/pathUtils";

const PaymentPage = () => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();
  const {
    shippingAddressId,
    shippingEmailId,
    shippingPhoneId,
    canAccessPayment,
    setCanAccessPayment,
    setPaymentResponseData,
  } = useOrderStore();

  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [pointsToRedeemForApi, setPointsToRedeemForApi] = useState(0);
  // Tracks whether the user has manually edited the redeem amount.
  // While false, pointsToRedeem stays auto-synced to the latest minRequiredPoints
  // returned from the API (so cart add/delete updates both the slider min label
  // AND the input value above it).
  const userModifiedPointsRef = useRef(false);
  const { data } = useGetCartPointsInfo({
    currencyType: activeCurrency,
    pointsToRedeem: pointsToRedeemForApi,
  });
  const { data: cart } = useGetCart({ currencyType: activeCurrency });
  const { data: cartProducts } = useGetProductsByIds(cart ? Array.from(cart.keys()) : []);
  const { mutateAsync: initiateOrder } = useInitiateOrder();
  const { handlePayment } = useRazorpay();
  const axios = useAxios();
  const [hasAccess, setHasAccess] = useState(canAccessPayment);
  const [initialCurrency, setInitialCurrency] = useState<typeof activeCurrency | null>(null);
  const [isInitialMount, setIsInitialMount] = useState(true);
  const [showRedirectModal, setShowRedirectModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showProcessingOrderModal, setShowProcessingOrderModal] = useState(false);

  // Helper to determine if cart contains vouchers
  const getCartItemType = (): "product" | "voucher" => {
    if (!cartProducts || cartProducts.length === 0) return "product";
    // If any item is a voucher, treat as voucher for error messages
    const hasVoucher = cartProducts.some((p) => p.productType === ProductType.digital_voucher);
    return hasVoucher ? "voucher" : "product";
  };

  const cartItemType = getCartItemType();

  // Manage body class for page-specific CSS overrides
  useEffect(() => {
    document.body.classList.add("payment-page");
    return () => {
      document.body.classList.remove("payment-page");
    };
  }, []);

  // Check access on mount and reset flag immediately after use (one-time use)
  useEffect(() => {
    if (!isInitialMount) return;

    if (canAccessPayment) {
      setHasAccess(true);
      setCanAccessPayment(false);
      setInitialCurrency(activeCurrency);
    } else {
      // Redirect to cart if user didn't come from cart page
      setHasAccess(false);
      toast.info(t("payment", "messages.redirectToCart"), {
        description: t("payment", "messages.redirectToCartDescription"),
        buttons: [
          {
            label: t("common", "buttons.goToCart") || "Go to cart",
            onClick: () => router.replace("/cart"),
            variant: "primary",
          },
        ],
      });
      router.replace("/cart");
    }
    // Mark initial mount as complete after first render
    setIsInitialMount(false);
  }, [activeCurrency, canAccessPayment, isInitialMount, router, setCanAccessPayment, t]);

  // Redirect if cart has out-of-stock items
  const hasOutOfStockInCart =
    cart &&
    cartProducts &&
    cartProducts
      .filter((p) => cart.has(p.productId))
      .some((p) => p.lmsProductInfo && !p.lmsProductInfo.isInStock);

  useEffect(() => {
    if (hasAccess && hasOutOfStockInCart) {
      setHasAccess(false);
      toast.error(t("cart", "orderSummary.outOfStockCannotProceed"), {
        buttons: [
          {
            label: t("common", "buttons.goToCart") || "Go to cart",
            onClick: () => router.replace("/cart"),
            variant: "primary",
          },
        ],
      });
      router.replace("/cart");
    }
  }, [hasAccess, hasOutOfStockInCart, router, t]);

  // Redirect to cart if currency changes while on payment page
  useEffect(() => {
    if (
      !isInitialMount &&
      hasAccess &&
      initialCurrency !== null &&
      activeCurrency !== initialCurrency
    ) {
      toast.info(t("payment", "messages.currencyChanged"), {
        description: t("payment", "messages.currencyChangedDescription"),
        buttons: [
          {
            label: t("common", "buttons.goToCart") || "Go to cart",
            onClick: () => router.replace("/cart"),
            variant: "primary",
          },
        ],
      });
      router.replace("/cart");
    }
  }, [activeCurrency, initialCurrency, hasAccess, isInitialMount, router, t]);

  React.useEffect(() => {
    const min = data?.minRequiredPoints;
    const max = data?.maxRedeemablePoints;
    if (min == null) return;

    // While the user hasn't manually edited the value, follow minRequiredPoints.
    // This handles initial load AND cart add/delete recalculations.
    if (!userModifiedPointsRef.current) {
      if (pointsToRedeem !== min) {
        setPointsToRedeem(min);
        setPointsToRedeemForApi(min);
      }
      return;
    }

    // User edited the value: only re-clamp if it falls outside the new bounds.
    if (pointsToRedeem < min) {
      setPointsToRedeem(min);
      setPointsToRedeemForApi(min);
    } else if (max != null && pointsToRedeem > max) {
      setPointsToRedeem(max);
      setPointsToRedeemForApi(max);
    }
  }, [data?.minRequiredPoints, data?.maxRedeemablePoints, pointsToRedeem]);

  const handlePointsChange = useCallback((value: number) => {
    userModifiedPointsRef.current = true;
    setPointsToRedeem(value);
  }, []);

  React.useEffect(() => {
    if (pointsToRedeem === 0) return;
    const t = setTimeout(() => setPointsToRedeemForApi(pointsToRedeem), 400);
    return () => clearTimeout(t);
  }, [pointsToRedeem]);

  const handlePayBalance = async (points: number): Promise<boolean> => {
    try {
      const initiateOrderResponse = await initiateOrder({
        pointsToRedeem: points,
        currencyType: activeCurrency,
        addressIdentifier: shippingAddressId,
        emailIdentifier: shippingEmailId,
        mobileIdentifier: shippingPhoneId,
      });

      trackOrderInitiated({
        currencyType: activeCurrency,
        order_reference: initiateOrderResponse.orderReference,
        order_confirmed: initiateOrderResponse.orderConfirmed,
        payment_required: initiateOrderResponse.paymentRequired,
        has_shipping_address: !!shippingAddressId,
        has_voucher_email: !!shippingEmailId,
        has_voucher_phone: !!shippingPhoneId,
      });

      const orderReference = initiateOrderResponse.orderReference;
      if (initiateOrderResponse.orderConfirmed) {
        router.replace(`/confirm-order/${orderReference}`);
        return true;
      }

      trackPaymentRedirectedToGateway({
        order_reference: initiateOrderResponse.orderReference,
      });

      setShowRedirectModal(false);

      await handlePayment({
        options: initiateOrderResponse.razorpayPaymentRequest,
        successCallbackHandler: (paymentResponse) => {
          setPaymentResponseData(paymentResponse);
          router.replace(`/confirm-order/${orderReference}`);
          return;
        },
        onDismiss: () => {
          setIsProcessing(false);
          sessionStorage.setItem("failedOrderReference", orderReference);
          router.replace("/payment-failed");
        },
        trackingParams: {
          order_reference: initiateOrderResponse.orderReference,
          currencyType: activeCurrency,
        },
      });
      return true;
    } catch (err) {
      const error = err as AxiosError;
      const msg = (error.response?.data as LmsErrorResponse)?.statusDesc;

      setShowRedirectModal(false);
      setIsProcessing(false);
      trackOrderInitiateFailed({ currencyType: activeCurrency, error_message: msg });
      const transformedMessage = transformApiMessage(
        msg || t("payment", "messages.failedToInitiateOrderDescription"),
        activeCurrency,
        cartItemType
      );
      toast.error(t("payment", "messages.failedToInitiateOrder"), {
        description: transformedMessage,
        buttons: [
          {
            label: t("common", "buttons.tryAgain") || "Try again",
            onClick: () => {},
            variant: "outline",
          },
          {
            label: t("common", "buttons.goToCart") || "Go to cart",
            onClick: () => navigateApp("/cart"),
            variant: "primary",
          },
        ],
      });
      return false;
    }
  };

  const handleSwipeToRedeem = async (points: number): Promise<boolean> => {
    try {
      setIsProcessing(true);

      const pointsInfoForRedeem = await fetchCartPointsInfo(axios, {
        currencyType: activeCurrency,
        pointsToRedeem: points,
      });
      const totalPayableAmount = pointsInfoForRedeem.totalPayableAmount ?? 0;

      if (totalPayableAmount > 0) {
        setShowRedirectModal(true);
      } else {
        setShowRedirectModal(false);
        setShowProcessingOrderModal(true);
      }

      trackRedeemPointsStarted({ currencyType: activeCurrency, points_to_redeem: points });

      return await handlePayBalance(points);
    } catch (err) {
      const error = err as AxiosError;
      const msg = (error.response?.data as LmsErrorResponse)?.statusDesc;
      setShowRedirectModal(false);
      setIsProcessing(false);
      setShowProcessingOrderModal(false);
      trackRedeemPointsFailed({
        currencyType: activeCurrency,
        points_to_redeem: points,
        error_message: msg,
      });
      const transformedMessage = transformApiMessage(
        msg || t("payment", "messages.redemptionFailedDescription"),
        activeCurrency,
        cartItemType
      );
      toast.error(t("payment", "messages.redemptionFailed"), {
        description: transformedMessage,
        buttons: [
          {
            label: t("common", "buttons.tryAgain") || "Try again",
            onClick: () => {},
            variant: "outline",
          },
          {
            label: t("common", "buttons.goToCart") || "Go to cart",
            onClick: () => navigateApp("/cart"),
            variant: "primary",
          },
        ],
      });
      return false;
    }
  };

  const breadcrumbItems = [
    {
      label: t("payment", "breadcrumb.home"),
      href: "/",
    },
    {
      label: t("cart", "breadcrumb.cart"),
      href: "/cart",
    },
    {
      label: t("payment", "breadcrumb.payment"),
    },
  ];

  if (!hasAccess) {
    return null; // Component will redirect, return null to avoid flash
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-white">
        <Breadcrumb items={breadcrumbItems} />
        {/* Skeleton matches layout: max-w-[826px], flex-col on mobile, flex-row on desktop, order-last for summary on mobile */}
        <div className="max-w-[826px] mx-auto px-4 md:px-0 py-0 md:py-8 flex flex-col md:flex-row justify-center gap-6 md:gap-16">
          {/* Left: RedeemPoints - on mobile shows after order summary (order-last) */}
          <div className="w-full md:w-[400px] order-2 md:order-1 space-y-5">
            {/* Mobile: Total payable accordion strip */}
            <div className="md:hidden -mx-4 border-b border-[#E2E2E2] px-4 pb-4">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "100%", height: 52, borderRadius: 1 }}
              />
            </div>
            {/* Points card skeleton */}
            <div className="w-full">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: 280,
                  borderRadius: 2,
                }}
              />
            </div>
            {/* Agreement + CTA skeleton */}
            <div className="flex gap-3">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: 20, height: 20, borderRadius: 1, flexShrink: 0 }}
              />
              <DsSkeleton variant="text" animation="wave" sx={{ flex: 1, height: 48 }} />
            </div>
            <div className="w-full h-14 rounded-lg overflow-hidden">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "100%", height: "100%" }}
              />
            </div>
          </div>
          {/* Right: PaymentOrderSummary - on mobile shows first (order-1) */}
          <div className="w-full md:w-[386px] order-1 md:order-2 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <DsSkeleton variant="text" animation="wave" sx={{ width: 140, height: 20 }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: 80, height: 24 }} />
            </div>
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex justify-between">
                  <DsSkeleton variant="text" animation="wave" sx={{ width: "40%", height: 16 }} />
                  <DsSkeleton variant="text" animation="wave" sx={{ width: 60, height: 16 }} />
                </div>
              ))}
            </div>
            <DsSkeleton variant="rectangular" animation="wave" sx={{ width: "100%", height: 1 }} />
            <div className="flex items-center gap-2 justify-center py-2">
              <DsSkeleton variant="circular" animation="wave" sx={{ width: 32, height: 32 }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: 160, height: 16 }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const pointsInfo = data;

  return (
    <div className="min-h-screen bg-white">
      <Breadcrumb items={breadcrumbItems} />

      <div
        className={`max-w-[826px] mx-auto px-4 md:px-0 py-0 md:py-8 flex flex-col md:flex-row justify-center gap-16 ${isProcessing ? "pointer-events-none" : ""}`}
      >
        <div className="w-full md:w-[400px]">
          <RedeemPoints
            key={pointsInfo.currencyType}
            pointsInfo={pointsInfo}
            pointsToRedeem={pointsToRedeem}
            onPointsChange={handlePointsChange}
            onSwipeToRedeem={handleSwipeToRedeem}
          />
        </div>

        {/* Right Column - Order Details */}
        <PaymentOrderSummary
          pointsInfo={pointsInfo}
          pointsToRedeem={pointsToRedeem}
          className="w-full md:w-[386px] order-last"
        />
      </div>

      {/* Modals */}
      <RedirectModal open={showRedirectModal} />
      <ProcessingOrderModal open={showProcessingOrderModal} />
    </div>
  );
};

export default PaymentPage;
