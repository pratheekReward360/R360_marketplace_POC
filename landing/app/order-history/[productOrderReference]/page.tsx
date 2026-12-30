"use client";

import React, { useCallback } from "react";
import OrderInfo from "@/app/order-history/[productOrderReference]/OrderInfo";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import OrderDetails from "@/app/order-history/[productOrderReference]/OrderDetails";
import HelpLink from "@/app/order-history/[productOrderReference]/HelpLink";
import OrderStatus from "@/app/order-history/[productOrderReference]/OrderStatus";
import PaymentDetails from "@/app/order-history/[productOrderReference]/PaymentDetails";
import { useGetOrderDetails } from "@/apis/lms/orderApis";
import { useParams } from "next/navigation";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import { DsSkeleton } from "@am92/react-design-system";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useContent } from "@/Provider/ContentProvider";
import { first } from "es-toolkit/compat";
import { ChevronDown, ChevronLeft, Download } from "lucide-react";
import Link from "next/link";
import { downloadBlob } from "@/lib/downloadFile";
import { formatOrderDateShort } from "@/lib/dateUtils";
import { getProductDisplayName, useStatusText } from "@/app/order-history/orderHelper";

const OrderDetailsPage = () => {
  const { t } = useContent();
  const showDownloadOnMobile = t("common", "showDownloadOnMobile") === "true";
  const getStatusText = useStatusText();
  const params = useParams();
  const productOrderReference = params.productOrderReference as string;
  const [isPaymentOpen, setIsPaymentOpen] = React.useState(false);

  const { data: orderDetails, isFetching } = useGetOrderDetails({
    productOrderReference,
  });

  const { data: orderProducts, isFetching: isFetchingOrderProduct } = useGetProductsByIds(
    orderDetails ? [orderDetails.productID!] : [],
    { includeInactive: true }
  );

  const orderProduct = first(orderProducts);

  const handleDownloadOrder = useCallback(() => {
    if (!orderDetails) return;

    const csvRows = [
      ["Order Reference", "Product", "Status", "Placed On", "Item Code", "Quantity", "Points Used"],
      [
        orderDetails.productOrderReference,
        getProductDisplayName(orderProduct?.name || orderDetails.productName, t) || "",
        getStatusText(orderDetails),
        formatOrderDateShort(orderDetails.orderDate).toUpperCase(),
        orderDetails.productID ?? "",
        String(orderDetails.quantity),
        String(orderDetails.pointsUsed),
      ],
    ];
    const csv = csvRows
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n");

    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
      `order-${orderDetails.productOrderReference}.csv`
    );
  }, [orderDetails, orderProduct, getStatusText, t]);

  if (isFetching || isFetchingOrderProduct) {
    return (
      <div className="min-w-0">
        <Breadcrumb
          items={[
            { label: t("order-history", "breadcrumb.home"), href: "/" },
            { label: t("order-history", "breadcrumb.orderHistory"), href: "/order-history" },
            { label: t("order-history", "breadcrumb.orderDetails") },
          ]}
        />
        <main className="page-main-container w-full w-container-responsive flex flex-col lg:flex-row lg:gap-[60px] xl:gap-[120px]">
          <div className="grow flex flex-col divide-y divide-neutral-200 border-b border-neutral-200 min-w-0">
            <div className="space-y-4 pb-6 pt-2 md:pt-0">
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{ width: "90%", maxWidth: 260, height: 28 }}
              />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "100%", height: 140, borderRadius: 1.5 }}
              />
            </div>
            <div className="space-y-4 py-6">
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{ width: "min(180px, 60%)", height: 22 }}
              />
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex gap-3 md:gap-4">
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: 80,
                      height: 80,
                      minWidth: 80,
                      borderRadius: 1.5,
                      flexShrink: 0,
                    }}
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "85%", height: 18 }} />
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "55%", height: 16 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mb-5 lg:w-1/3 lg:min-w-[280px] flex flex-col divide-y divide-neutral-200 border-b lg:border-transparent border-neutral-200 shrink-0">
            <div className="space-y-4 py-6">
              <DsSkeleton variant="text" animation="wave" sx={{ width: 130, height: 22 }} />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "100%", height: 90, borderRadius: 1.5 }}
              />
            </div>
            <div className="space-y-4 py-6">
              <DsSkeleton variant="text" animation="wave" sx={{ width: 130, height: 22 }} />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "100%", height: 130, borderRadius: 1.5 }}
              />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!orderDetails) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        {t("order-history", "noOrderDetails")}
      </div>
    );
  }

  return (
    <div className="min-w-0 bg-white min-h-screen">
      <div className="hidden lg:block">
        <Breadcrumb
          items={[
            { label: t("order-history", "breadcrumb.home"), href: "/" },
            { label: t("order-history", "breadcrumb.orderHistory"), href: "/order-history" },
            { label: t("order-history", "breadcrumb.orderDetails") },
          ]}
        />
      </div>
      <div className="lg:hidden flex items-center justify-between gap-3 p-4 bg-[#F8F9FA] border-b border-gray-100">
        <Link href="/order-history" className="flex items-center gap-2 min-w-0">
          <div className="size-8 bg-white rounded-full flex justify-center items-center font-bold shadow-sm shrink-0">
            <ChevronLeft className="size-5 text-gray-900 ml-[-2px]" />
          </div>
          <span className="font-bold text-gray-900 ml-1 text-base tracking-wide truncate">
            {t("order-history", "breadcrumb.orderDetails")}
          </span>
        </Link>
        {showDownloadOnMobile && (
          <button
            type="button"
            onClick={handleDownloadOrder}
            className="relative z-10 shrink-0 text-[#E91E63] text-xs sm:text-sm flex items-center gap-1.5 uppercase tracking-wide whitespace-nowrap cursor-pointer touch-manipulation min-h-9 px-1"
          >
            <Download className="size-[18px]" strokeWidth={2.5} />
            <span className="hidden sm:inline">{t("order-history", "actions.download")}</span>
          </button>
        )}
      </div>

      <main className="page-main-container w-full w-container-responsive flex flex-col lg:flex-row lg:gap-[60px] xl:gap-[120px] pb-10">
        <div className="grow min-w-0 flex flex-col lg:border-none lg:bg-transparent">
          <OrderInfo order={orderDetails} product={orderProduct} />
          <div className="lg:hidden">
            <OrderStatus order={orderDetails} />
          </div>
          <OrderDetails order={orderDetails} product={orderProduct} />
          <div className="hidden lg:block border-t border-gray-200">
            <HelpLink />
          </div>
        </div>

        <div className="mb-5 lg:w-[450px] min-w-0 flex flex-col shrink-0 lg:bg-transparent">
          <div className="lg:hidden">
            <button
              onClick={() => setIsPaymentOpen(!isPaymentOpen)}
              className="w-full flex items-center justify-between p-5 border-t border-b border-gray-100 font-bold text-gray-900 bg-white mb-4 md:mb-0"
            >
              <span>{t("order-history", "paymentDetails.title")}</span>
              <ChevronDown
                className={`size-5 text-gray-900 transition-transform ${isPaymentOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isPaymentOpen && (
              <div className="bg-white border-b border-gray-100">
                <PaymentDetails order={orderDetails} />
              </div>
            )}
          </div>

          <div className="hidden lg:block bg-white mt-4">
            <OrderStatus order={orderDetails} />
            <PaymentDetails order={orderDetails} />
          </div>

          <div className="lg:hidden border-b border-gray-100">
            <HelpLink />
          </div>
        </div>
      </main>

      <ScrollToTopButton />
    </div>
  );
};

export default OrderDetailsPage;
