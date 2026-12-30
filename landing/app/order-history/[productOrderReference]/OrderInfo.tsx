"use client";

import React, { ReactElement, useCallback, useState } from "react";
import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import { AxiosError } from "axios";
import { LmsErrorResponse, OrderDetails, OrderStatusGroup } from "@/apis/lms/entities";
import { useResendVoucher } from "@/apis/lms/orderApis";
import { toast } from "@/lib/toast";
import { formatDateTimeHumanized, isWithinSevenDays } from "@/lib/dateUtils";

import {
  getStatusIcon,
  useStatusLabel,
  useStatusText,
  getProductDisplayName,
  getProductImage,
  getOrderOverride,
  isVoucherOrder,
  isCmsProductUnavailable,
  canResendVoucher,
} from "@/app/order-history/orderHelper";
import { Product } from "@/common/cmsEntities/productEntities";
import Image from "@/components/ImageWithFallback";
import { useContent } from "@/Provider/ContentProvider";
import VoucherCardModal from "@/components/VoucherCardModal";
import ProductUnavailableOverlay from "@/components/ProductUnavailableOverlay";

interface OrderInfoProps {
  order: OrderDetails;
  product?: Product;
}

function OrderInfo({ order, product }: OrderInfoProps): ReactElement {
  const { t } = useContent();
  const getStatusText = useStatusText();
  const getStatusLabel = useStatusLabel();
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const { mutateAsync: resendVoucher, isPending: isResendingVoucher } = useResendVoucher();

  const isVoucher = isVoucherOrder(order, product);
  const showResendVoucher = canResendVoucher(order, product);
  const isOverrideProduct = !!getOrderOverride(order.productName, t);
  const isDelivered = order.orderStatusGroup === OrderStatusGroup.COMPLETED;
  const isCancelled =
    order.orderStatusGroup === OrderStatusGroup.CANCELLED || !!order.cancelledDate;
  const showRefundMessage = isCancelled && isWithinSevenDays(order.cancelledDate);
  const isShipped = !!order.dispatchedDate || isDelivered;
  const isProductUnavailable = isCmsProductUnavailable(product, {
    isOverride: isOverrideProduct,
    productsReady: true,
  });
  const canOpenVoucherModal = isVoucher;
  const productUrl =
    product && !isVoucher && product.uuid
      ? `/store/${product.category?.trim() || "all"}/${product.uuid}/${product.slug || "details"}`
      : null;

  const mrp =
    typeof product?.lmsProductInfo?.mrp === "number"
      ? product.lmsProductInfo.mrp
      : typeof product?.price === "number"
        ? product.price
        : undefined;

  const productImgSrc = getProductImage(order.productName, product?.image, t);
  const productDisplayName = getProductDisplayName(order.productName, t);

  const openVoucherModal = useCallback(() => {
    if (canOpenVoucherModal) {
      setVoucherModalOpen(true);
    }
  }, [canOpenVoucherModal]);

  const handleResendVoucher = useCallback(async () => {
    if (!order.productOrderReference) {
      return;
    }

    try {
      await resendVoucher({ productOrderReference: order.productOrderReference });

      toast.success(t("order-history", "resendVoucher.successMessage"), {
        display: "toast",
        description: t("order-history", "resendVoucher.successMessageDescription"),
        autoCloseMs: 4000,
      });
    } catch (err) {
      const error = err as AxiosError<LmsErrorResponse>;
      const msg = error?.response?.data?.statusDesc;

      toast.error(t("order-history", "resendVoucher.failedMessage"), {
        description: msg || t("order-history", "resendVoucher.failedMessageDescription"),
        buttons: [
          {
            label: t("common", "buttons.tryAgain") || "Try again",
            onClick: () => handleResendVoucher(),
            variant: "outline",
          },
          { label: t("common", "buttons.ok") || "OK", onClick: () => {}, variant: "primary" },
        ],
      });
    }
  }, [order.productOrderReference, resendVoucher, t]);

  return (
    <div className="p-5 lg:px-0 mb-4">
      {isOverrideProduct ? (
        <div className="mb-4">
          <h2 className="text-lg md:text-xl font-bold text-gray-900">
            {getProductDisplayName(order.productName, t)}
          </h2>
        </div>
      ) : (
        <div className="flex items-start gap-2 mb-4">
          {getStatusIcon(order)}

          <div className="flex flex-col gap-1">
            <h2 className="text-lg md:text-xl font-bold text-gray-900">{getStatusText(order)}</h2>
            <p className="text-sm text-gray-500 font-medium">
              {t("order-history", "orderInfo.placedOn", {
                date: formatDateTimeHumanized(order.orderDate).toUpperCase(),
              })}
            </p>
          </div>
        </div>
      )}

      {/* Product Info */}
      <div className="flex items-start gap-4">
        {canOpenVoucherModal ? (
          <button
            type="button"
            onClick={openVoucherModal}
            className="relative size-[72px] md:size-[88px] bg-[#F7F8FA] border border-gray-100 hover:opacity-80 transition-opacity flex-shrink-0 cursor-pointer overflow-hidden"
          >
            {productImgSrc ? (
              <Image
                src={productImgSrc}
                alt={order.productName}
                fill
                className="object-contain mix-blend-multiply p-2"
              />
            ) : null}
            {isProductUnavailable && <ProductUnavailableOverlay compact />}
          </button>
        ) : productUrl ? (
          <Link
            href={productUrl}
            className="relative size-[72px] md:size-[88px] bg-[#F7F8FA] border border-gray-100 hover:opacity-80 transition-opacity flex-shrink-0 overflow-hidden"
          >
            {productImgSrc ? (
              <Image
                src={productImgSrc}
                alt={order.productName}
                fill
                className="object-contain mix-blend-multiply p-2"
              />
            ) : null}
            {isProductUnavailable && <ProductUnavailableOverlay compact />}
          </Link>
        ) : (
          <div className="relative size-[72px] md:size-[88px] bg-[#F7F8FA] border border-gray-100 shrink-0 overflow-hidden">
            {productImgSrc ? (
              <Image
                src={productImgSrc}
                alt={order.productName}
                fill
                className="object-contain mix-blend-multiply p-2"
              />
            ) : null}
            {isProductUnavailable && <ProductUnavailableOverlay compact />}
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0 flex-1 mt-1">
            {!isOverrideProduct &&
              (canOpenVoucherModal ? (
                <button
                  type="button"
                  onClick={openVoucherModal}
                  className="font-medium text-[15px] mb-2 text-gray-900 hover:text-[#A11450] transition-colors cursor-pointer block text-left"
                >
                  {productDisplayName}
                </button>
              ) : productUrl ? (
                <Link
                  href={productUrl}
                  className="font-medium text-[15px] mb-2 text-gray-900 hover:text-[#A11450] transition-colors cursor-pointer block"
                >
                  {productDisplayName}
                </Link>
              ) : (
                <h3 className="font-medium text-[15px] mb-2 text-gray-900">{productDisplayName}</h3>
              ))}
            <div className="font-medium text-sm text-gray-600 flex items-center gap-3">
              <span>
                {t("order-history", "orderInfo.qty")}{" "}
                <span className="font-bold text-gray-900">{order.quantity}</span>
              </span>
            </div>
          </div>

          {(isVoucher && (typeof mrp === "number" || isDelivered)) ||
          typeof mrp === "number" ||
          showResendVoucher ? (
            <div className="shrink-0 flex flex-col items-start sm:items-end gap-1.5 sm:mt-1">
              {isVoucher && (typeof mrp === "number" || isDelivered) ? (
                isDelivered ? (
                  <div className="flex flex-col items-start gap-1.5 sm:items-end">
                    {typeof mrp === "number" &&
                      (canOpenVoucherModal ? (
                        <button
                          type="button"
                          onClick={openVoucherModal}
                          className="inline-flex items-center gap-0.5 font-bold text-gray-900 hover:text-[#A11450] transition-colors cursor-pointer text-[15px]"
                        >
                          ₹{mrp.toLocaleString("en-IN")}
                          <ChevronRight className="size-4" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 font-bold text-gray-900 text-[15px]">
                          ₹{mrp.toLocaleString("en-IN")}
                        </span>
                      ))}
                    {showResendVoucher && (
                      <button
                        type="button"
                        onClick={handleResendVoucher}
                        disabled={isResendingVoucher}
                        className="text-sm font-medium text-[#A11450] underline hover:no-underline disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {t("order-history", "orderInfo.resendVoucher")}
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {typeof mrp === "number" && (
                      <button
                        type="button"
                        onClick={openVoucherModal}
                        disabled={!canOpenVoucherModal}
                        className="inline-flex items-center gap-0.5 font-bold text-gray-900 hover:text-[#A11450] transition-colors cursor-pointer text-[15px] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-gray-900"
                        aria-describedby="voucher-view-hint"
                      >
                        ₹{mrp.toLocaleString("en-IN")}
                        <ChevronRight className="size-4" />
                      </button>
                    )}
                    <div id="voucher-view-hint" className="flex items-start gap-1.5 sm:text-right">
                      <Info
                        className="size-3.5 text-gray-500 shrink-0 mt-0.5"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <p className="text-[12px] leading-snug text-gray-500 font-medium">
                        {t("order-history", "orderInfo.voucherViewHint")}
                      </p>
                    </div>
                  </>
                )
              ) : typeof mrp === "number" ? (
                productUrl ? (
                  <Link
                    href={productUrl}
                    className="inline-flex items-center gap-0.5 font-bold text-gray-900 hover:text-[#A11450] transition-colors cursor-pointer text-[15px]"
                  >
                    ₹{mrp.toLocaleString("en-IN")}
                    <ChevronRight className="size-4" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center font-bold text-gray-900 text-[15px]">
                    ₹{mrp.toLocaleString("en-IN")}
                  </span>
                )
              ) : showResendVoucher ? (
                <button
                  type="button"
                  onClick={handleResendVoucher}
                  disabled={isResendingVoucher}
                  className="text-sm font-medium text-[#A11450] underline hover:no-underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("order-history", "orderInfo.resendVoucher")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {!isDelivered &&
        (showRefundMessage ||
          (!isCancelled && ((!isVoucher && isShipped) || !!order.orderDate))) && (
          <div className="mt-8 bg-[#F4F3ED] rounded-sm px-4 py-3 flex items-start gap-2.5 max-w-full">
            <Info className="size-5 text-gray-900 shrink-0 mt-0.5" />
            <p className="text-[14px] font-medium text-gray-900">
              {showRefundMessage
                ? t("order-history", "orderStatusInfo.refundInitiated")
                : !isVoucher && isShipped
                  ? t("order-history", "orderStatusInfo.shippedCancellationClosed")
                  : t("order-history", "orderStatusInfo.placedReceived")}
            </p>
          </div>
        )}

      {isVoucher && (
        <VoucherCardModal
          open={voucherModalOpen}
          onOpenChange={setVoucherModalOpen}
          productUuid={product?.uuid}
          productName={order.productName}
          lmsProductId={order.productID}
          orderStatusGroup={order.orderStatusGroup}
          productOrderReference={order.productOrderReference}
          voucherDetails={order.voucherDetails}
          forceUnavailable={isProductUnavailable}
        />
      )}
    </div>
  );
}

export default OrderInfo;
