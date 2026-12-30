"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "@/components/ImageWithFallback";
import { ChevronRight } from "lucide-react";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { formatPoints } from "@/lib/utils";
import { formatDateHumanized } from "@/lib/dateUtils";
import { CurrencyType, OrderHistoryItem } from "@/apis/lms/entities";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import FrequentlyPairedTogether from "@/app/confirm-order/[orderReference]/FrequentlyPairedTogether";
import { useContent } from "@/Provider/ContentProvider";
import SuccessCheckAnimation from "@/components/SuccessCheckAnimation";
import VoucherCardModal from "@/components/VoucherCardModal";
import { DsSkeleton } from "@am92/react-design-system";

interface PaymentStatusProps {
  orderReference: string;
  orderItems?: OrderHistoryItem[];
  orderProducts?: Product[];
  isLoadingOrderItems?: boolean;
  totalPointsUsed?: number;
  currencyType?: CurrencyType;
}

function PaymentStatus({
  orderReference,
  orderItems = [],
  orderProducts = [],
  isLoadingOrderItems = false,
  totalPointsUsed = 0,
  currencyType = CurrencyType.Points,
}: PaymentStatusProps) {
  const { t } = useContent();
  const [voucherModal, setVoucherModal] = useState<{
    uuid: string;
    name: string;
    orderStatusGroup: string;
    productOrderReference: string;
  } | null>(null);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);

  // Create a map of productId to Product
  const productMap = new Map(orderProducts.map((p) => [p.productId, p]));

  // Get the first order item for frequently paired together
  const firstOrderItem = orderItems[0];
  const firstProduct = firstOrderItem ? productMap.get(firstOrderItem.productId) : undefined;

  const voucherItems = orderItems.filter((item) => {
    const product = productMap.get(item.productId);
    return product?.productType === ProductType.digital_voucher;
  });

  const physicalItems = orderItems.filter((item) => {
    const product = productMap.get(item.productId);
    return product?.productType !== ProductType.digital_voucher;
  });

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-0">
      {/* Success Header */}
      <div className="flex flex-col items-center justify-center text-center py-8 mb-8">
        <SuccessCheckAnimation size={120} className="mb-4" />
        <h1 className="font-semibold text-xl md:text-2xl mb-3">
          {t("confirm-order", "paymentStatus.success.title")}
        </h1>
        <p className="text-neutral-600 text-base mb-2 max-w-md">
          {t("confirm-order", "paymentStatus.success.description")}
        </p>

        {/* Order ID */}
        <div className="mb-4">
          <p
            style={{
              fontFamily: "var(--font-lato), Lato, sans-serif",
              fontWeight: 400,
              fontSize: "16px",
              lineHeight: "24px",
              letterSpacing: "0.16px",
              textAlign: "center",
              color: "#737373",
            }}
          >
            {t("confirm-order", "paymentStatus.success.orderId")}{" "}
            <span className="text-[#737373]">#{orderReference}</span>
          </p>
        </div>

        {/* Points Redeemed Badge */}
        {totalPointsUsed > 0 && (
          <div
            className="inline-flex items-center mb-6 font-semibold text-sm"
            style={{
              display: "flex",
              padding: "8px 16px",
              alignItems: "center",
              gap: "8px",
              borderRadius: "40px",
              borderTop: "2px solid #FFD2B0",
              borderLeft: "2px solid #FFD2B0",
              borderRight: "2px solid #FFD2B0",
              borderBottom: "none",
              background: "linear-gradient(270deg, #FFFEFA 0%, #FFF3D7 100%)",
            }}
          >
            <ActiveCurrencyIcon size={16} currency={currencyType} />
            <span>
              {currencyType === CurrencyType.Points
                ? t("confirm-order", "paymentStatus.success.pointsRedeemed", {
                    points: formatPoints(totalPointsUsed),
                    currency: "points",
                  })
                : t("confirm-order", "paymentStatus.success.milesRedeemed", {
                    points: formatPoints(totalPointsUsed),
                    currency: "miles",
                  })}
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-3 w-full max-w-md">
          <div className="flex flex-row gap-2 sm:gap-3">
            <Link href="/order-history" className="flex-1">
              <Button
                variant="outline"
                className="w-full text-primary hover:bg-primary/5 text-xs sm:text-sm h-10 sm:h-11 px-2 sm:px-4 font-semibold"
              >
                {t("confirm-order", "paymentStatus.success.orderHistory")}
              </Button>
            </Link>
            <Link href="/store" className="flex-1">
              <Button className="w-full bg-primary text-white hover:bg-primary/90 text-xs sm:text-sm h-10 sm:h-11 px-2 sm:px-4 font-semibold">
                {t("confirm-order", "paymentStatus.success.continueShopping")}
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Items in Your Order */}
      <div className="max-w-md mx-auto w-full">
        {isLoadingOrderItems && <OrderItemsSkeleton />}

        {/* Physical Products Group */}
        {physicalItems.length > 0 && (
          <>
            <hr className="border-t border-neutral-200 my-6" />
            <h2 className="text-xl font-semibold mb-4">
              {t("confirm-order", "paymentStatus.success.itemsInOrder")}
            </h2>
            <div className="flex flex-col">
              {physicalItems.map((item) => {
                const product = productMap.get(item.productId);
                const productUrl = `/store/${product?.category}/${product?.uuid}/${product?.slug || "details"}`;

                return (
                  <div key={item.productOrderReference} className="flex items-center gap-4 py-4">
                    <Link
                      href={productUrl}
                      className="relative w-20 h-20 md:w-24 md:h-24 bg-[#F3F5F7] rounded-md flex-shrink-0 hover:opacity-80 transition-opacity"
                    >
                      <Image
                        src={product?.image || ""}
                        alt={item.productName}
                        fill
                        className="object-contain mix-blend-multiply"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link
                        href={productUrl}
                        className="hover:text-primary transition-colors cursor-pointer block mb-1"
                        style={{
                          fontFamily: "var(--font-lato), Lato, sans-serif",
                          fontWeight: 600,
                          fontSize: "16px",
                          lineHeight: "24px",
                          letterSpacing: "0.16px",
                          textAlign: "left",
                          color: "#282828",
                        }}
                      >
                        {item.productName}
                      </Link>
                      <p className="text-sm text-neutral-600">
                        {item.expectedDeliveryDate
                          ? `Delivery in ${formatDateHumanized(item.expectedDeliveryDate)}`
                          : t("confirm-order", "paymentStatus.success.deliveryInDays")}
                      </p>
                    </div>
                    <Link
                      href={`/order-history/${item.productOrderReference}`}
                      className="flex-shrink-0"
                    >
                      <ChevronRight className="size-5 text-neutral-400 hover:text-primary transition-colors cursor-pointer" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Vouchers Group */}
        {voucherItems.length > 0 && (
          <>
            <hr className="border-t border-neutral-200 my-6" />
            <h2 className="text-xl font-semibold mb-4">
              {t("confirm-order", "paymentStatus.success.vouchersReady")}
            </h2>
            <div className="flex flex-col">
              {voucherItems.map((item) => {
                const product = productMap.get(item.productId);
                const mrp = product?.lmsProductInfo?.mrp;
                const openModal = () => {
                  if (product) {
                    setVoucherModal({
                      uuid: product.uuid,
                      name: item.productName,
                      orderStatusGroup: item.orderStatusGroup,
                      productOrderReference: item.productOrderReference,
                    });
                    setVoucherModalOpen(true);
                  }
                };

                return (
                  <div key={item.productOrderReference} className="flex items-center gap-4 py-4">
                    <button
                      onClick={openModal}
                      className="relative w-20 h-20 md:w-24 md:h-24 bg-[#F3F5F7] rounded-md flex-shrink-0 hover:opacity-80 transition-opacity text-left"
                    >
                      <Image
                        src={product?.image || ""}
                        alt={item.productName}
                        fill
                        className="object-contain mix-blend-multiply"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={openModal}
                        className="hover:text-primary transition-colors cursor-pointer block mb-1 text-left w-full"
                        style={{
                          fontFamily: "var(--font-lato), Lato, sans-serif",
                          fontWeight: 600,
                          fontSize: "16px",
                          lineHeight: "24px",
                          letterSpacing: "0.16px",
                          color: "#282828",
                        }}
                      >
                        {item.productName}
                      </button>
                    </div>
                    {typeof mrp === "number" && (
                      <button
                        type="button"
                        onClick={openModal}
                        className="flex-shrink-0 inline-flex items-center gap-0.5 font-semibold text-neutral-900 hover:text-primary transition-colors cursor-pointer"
                      >
                        ₹{mrp.toLocaleString("en-IN")}
                        <ChevronRight className="size-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
        {voucherModal && (
          <VoucherCardModal
            open={voucherModalOpen}
            onOpenChange={(open) => {
              setVoucherModalOpen(open);
              if (!open) {
                setTimeout(() => setVoucherModal(null), 250);
              }
            }}
            productUuid={voucherModal.uuid}
            productName={voucherModal.name}
          />
        )}
        <hr className="border-t border-neutral-200 my-6" />
      </div>

      {/* Frequently Paired Together */}
      {firstOrderItem && firstProduct && (
        <FrequentlyPairedTogether
          purchasedProductCategory={firstOrderItem.productCategory}
          purchasedProductId={firstOrderItem.productId}
          purchasedProductUuid={firstProduct.uuid}
          purchasedProductType={firstProduct.productType}
          mainCategorySlug={firstProduct.category}
        />
      )}
    </div>
  );
}

function OrderItemsSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex gap-3 md:gap-4 py-4 items-center">
          <DsSkeleton
            variant="rectangular"
            animation="wave"
            className="w-20! h-20! md:w-24! md:h-24!"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <DsSkeleton variant="text" animation="wave" sx={{ width: "85%", height: 18 }} />
            <DsSkeleton variant="text" animation="wave" sx={{ width: "55%", height: 16 }} />
          </div>
        </div>
      ))}
    </>
  );
}

export default PaymentStatus;
