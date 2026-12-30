"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import PaymentStatus from "@/app/confirm-order/[orderReference]/paymentStatus";
import { useParams, useRouter } from "next/navigation";
import { useConfirmPayment, useGetOrders } from "@/apis/lms/orderApis";
import { AxiosError } from "axios";
import { LmsErrorResponse } from "@/apis/lms/entities";
import StarSpinner from "@/components/star-spinner";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useOrderStore } from "@/app/cart/orderStore";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import { useContent } from "@/Provider/ContentProvider";
import {
  trackPaymentConfirmationFailed,
  trackPaymentConfirmationStarted,
  trackPaymentFailure,
  trackPaymentSuccess,
} from "@/lib/analytics/events";

export default function PaymentStatusPage() {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const params = useParams();
  const router = useRouter();
  const orderReference = params.orderReference as string;

  const [isPending, setIsPending] = useState(true);
  const { paymentResponseData } = useOrderStore();
  const { mutateAsync: confirmPayment, data: confirmPaymentResponse } = useConfirmPayment();

  const isSuccess = !!confirmPaymentResponse?.paymentSuccess;
  const currencyType = confirmPaymentResponse?.currencyType || activeCurrency;

  // Get all orders to filter by orderReference
  const { data: allOrders, isFetching: isFetchingOrders } = useGetOrders(
    {
      currencyType,
      page: 1,
      perPage: 100,
      orderReference: orderReference,
    },
    { enabled: isSuccess }
  );

  // Filter orders by completedOrderReference
  const orderItems = useMemo(() => {
    return allOrders || [];
  }, [allOrders]);

  // Get product IDs from order items
  const productIds = useMemo(() => {
    return orderItems.map((item) => item.productId).filter(Boolean);
  }, [orderItems]);

  // Fetch product details (include inactive so purchased vouchers still resolve)
  const { data: orderProducts, isFetching: isFetchingProducts } = useGetProductsByIds(productIds, {
    includeInactive: true,
  });

  const totalPointsUsed = confirmPaymentResponse?.totalPointsUsed || 0;

  const handlePaymentConfirmation = useCallback(async () => {
    const params = paymentResponseData;

    try {
      trackPaymentConfirmationStarted({ gateway_param_keys: Object.keys(params || {}) });
      await confirmPayment({ orderReference, paymentGatewayParams: params });
    } catch (err) {
      const error = err as AxiosError;
      const msg = (error.response?.data as LmsErrorResponse)?.statusDesc;

      trackPaymentConfirmationFailed({ error_message: msg });
    } finally {
      setIsPending(false);
    }
  }, [confirmPayment, orderReference, paymentResponseData]);

  useEffect(() => {
    handlePaymentConfirmation().then();
  }, [handlePaymentConfirmation]);

  useEffect(() => {
    if (isPending || isSuccess) return;

    sessionStorage.setItem("failedOrderReference", orderReference);
    router.replace("/payment-failed");
  }, [isPending, isSuccess, orderReference, router]);

  const didTrackOutcomeRef = React.useRef(false);

  useEffect(() => {
    if (didTrackOutcomeRef.current) return;

    if (isSuccess && orderItems.length > 0) {
      didTrackOutcomeRef.current = true;
      trackPaymentSuccess({
        currencyType: activeCurrency,
        order_reference: orderReference,
        total_points_used: totalPointsUsed,
        item_count: orderItems.length,
        product_ids: orderItems.map((it) => it.productId).filter(Boolean),
      });
      return;
    }

    if (!isSuccess && !isPending) {
      didTrackOutcomeRef.current = true;
      trackPaymentFailure({
        currencyType: activeCurrency,
        order_reference: orderReference,
      });
    }
  }, [activeCurrency, isPending, isSuccess, orderItems, orderReference, totalPointsUsed]);

  if (isPending || !isSuccess) {
    return (
      <div className="flex items-center flex-col gap-4 justify-center h-screen -mt-20 font-semibold text-center">
        <StarSpinner />
        <p className="max-w-sm">{t("confirm-order", "confirmingPayment")}</p>
      </div>
    );
  }

  const breadcrumbItems = [
    {
      label: t("confirm-order", "breadcrumb.home"),
      href: "/",
    },
    {
      label: t("confirm-order", "breadcrumb.orderConfirmation"),
    },
  ];

  const isLoadingOrderItems = isFetchingOrders || isFetchingProducts;

  return (
    <div>
      <Breadcrumb items={breadcrumbItems} />

      <main className="page-main-container">
        <PaymentStatus
          orderReference={orderReference || ""}
          orderItems={orderItems}
          orderProducts={orderProducts || []}
          isLoadingOrderItems={isLoadingOrderItems}
          totalPointsUsed={totalPointsUsed}
          currencyType={currencyType}
        />
      </main>
    </div>
  );
}
