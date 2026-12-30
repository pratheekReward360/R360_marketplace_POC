"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGetCart, useGetCartPointsInfo } from "@/apis/lms/cartApis";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useContent } from "@/Provider/ContentProvider";
import PaymentFailedStatus from "./paymentFailedStatus";
import { DsSkeleton } from "@am92/react-design-system";

const PaymentFailedPage = () => {
  const { t } = useContent();
  const router = useRouter();
  const { activeCurrency } = useActiveCurrency();
  const [orderReference, setOrderReference] = useState<string>("");

  const { data: cart } = useGetCart({ currencyType: activeCurrency });
  const { data: cartProducts } = useGetProductsByIds(cart ? Array.from(cart.keys()) : []);
  const { data: pointsInfo } = useGetCartPointsInfo({
    currencyType: activeCurrency,
    pointsToRedeem: 0,
  });

  // Get orderReference from sessionStorage or URL
  useEffect(() => {
    const storedOrderReference = sessionStorage.getItem("failedOrderReference");
    if (storedOrderReference) {
      setOrderReference(storedOrderReference);
      sessionStorage.removeItem("failedOrderReference");
    }
  }, []);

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

  const isLoading = !cart || !cartProducts || !pointsInfo;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white">
        <Breadcrumb items={breadcrumbItems} />
        <div className="max-w-[826px] mx-auto px-4 md:px-0 py-0 md:py-8 flex flex-col items-center gap-6">
          {/* Error icon skeleton */}
          <DsSkeleton
            variant="circular"
            animation="wave"
            sx={{ width: 120, height: 120, borderRadius: "50%" }}
          />
          {/* Title skeleton */}
          <DsSkeleton variant="text" animation="wave" sx={{ width: 300, height: 32 }} />
          {/* Description skeleton */}
          <DsSkeleton variant="text" animation="wave" sx={{ width: 400, height: 20 }} />
          {/* Order ID skeleton */}
          <DsSkeleton variant="text" animation="wave" sx={{ width: 250, height: 18 }} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <Breadcrumb items={breadcrumbItems} />

      <main className="page-main-container">
        <PaymentFailedStatus
          orderReference={orderReference}
          cartItems={Array.from(cart?.entries() || [])}
          cartProducts={cartProducts || []}
          pointsInfo={pointsInfo}
          currencyType={activeCurrency}
        />
      </main>
    </div>
  );
};

export default PaymentFailedPage;
