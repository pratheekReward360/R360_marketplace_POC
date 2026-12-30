"use client";

import { OrderDetails, OrderHistoryItem, OrderStatusGroup } from "@/apis/lms/entities";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import { CheckCircle2, Clock, Loader, Undo2, XCircle } from "lucide-react";
import { formatDateHumanized } from "@/lib/dateUtils";
import { useContent } from "@/Provider/ContentProvider";
import { properPath } from "@/lib/pathUtils";

import { ORDER_OVERRIDES, OrderOverrideConfig } from "./orderConstants";
import { ContentConfig } from "@/config";

export function getOrderOverride(
  name: string | undefined | null,
  t: (namespace: keyof ContentConfig, key: string) => any
): OrderOverrideConfig | undefined {
  if (!name) return undefined;
  const override = t("order_overrides", name);
  return (override && typeof override === "object" ? override : ORDER_OVERRIDES[name]) as
    | OrderOverrideConfig
    | undefined;
}

export function getStatusIcon(order: OrderHistoryItem | OrderDetails) {
  const statusIconMap: Record<OrderStatusGroup, React.ReactNode> = {
    [OrderStatusGroup.COMPLETED]: (
      <CheckCircle2 className="size-[22px] text-green-600 shrink-0" strokeWidth={2} />
    ),
    [OrderStatusGroup.CANCELLED]: (
      <XCircle className="size-[22px] text-red-600 shrink-0" strokeWidth={2} />
    ),
    [OrderStatusGroup.FAILED]: (
      <XCircle className="size-[22px] text-red-600 shrink-0" strokeWidth={2} />
    ),
    [OrderStatusGroup.AWAITING_CONFIRMATION]: (
      <Loader className="size-[22px] text-[#E74C3C] shrink-0" strokeWidth={2} />
    ),
    [OrderStatusGroup.PROCESSING]: (
      <Clock className="size-[22px] text-[#E74C3C] shrink-0" strokeWidth={2} />
    ),
    [OrderStatusGroup.RETURNED]: (
      <Undo2 className="size-[22px] text-[#E74C3C] shrink-0" strokeWidth={2} />
    ),
  };

  return statusIconMap[order.orderStatusGroup] ?? statusIconMap[OrderStatusGroup.PROCESSING];
}

export function getProductDisplayName(
  name: string | undefined | null,
  t: (namespace: keyof ContentConfig, key: string) => any
): string | undefined {
  if (!name) return undefined;

  const override = t("order_overrides", name);
  const finalOverride = override && typeof override === "object" ? override : ORDER_OVERRIDES[name];

  if (finalOverride) return finalOverride.localeKey;
  return name;
}

export function getProductImage(
  productName: string | undefined | null,
  cmsImage: string | undefined | null,
  t: (namespace: keyof ContentConfig, key: string) => any
): string | undefined {
  if (cmsImage) return cmsImage;
  if (!productName) return undefined;

  const override = t("order_overrides", productName);
  const finalOverride =
    override && typeof override === "object" ? override : ORDER_OVERRIDES[productName];

  if (finalOverride) {
    const path = finalOverride.imagePath;
    if (path.startsWith("http")) return path;
    return properPath(path);
  }

  return undefined;
}

const LMS_DIGITAL_VOUCHER_TYPE = 2;

export function isVoucherOrder(order: OrderDetails, product?: Product | null): boolean {
  // Prefer LMS order signals so inactive/unpublished CMS products do not misclassify vouchers.
  if (order.voucherDetails) {
    return true;
  }
  if (order.productType === LMS_DIGITAL_VOUCHER_TYPE) {
    return true;
  }
  if (product?.productType === ProductType.digital_voucher) {
    return true;
  }
  if (product?.productType === ProductType.physical) {
    return false;
  }

  const hasShipping = !!(
    order.shippingAddressLine1 ||
    order.shippingAddressLine2 ||
    order.shippingCity
  );
  return !product && !hasShipping && !!(order.customerEmail || order.customerPhoneNumber);
}

export function canResendVoucher(order: OrderDetails, product?: Product | null): boolean {
  return isVoucherOrder(order, product) && order.orderStatusGroup === OrderStatusGroup.COMPLETED;
}

export function isCmsProductUnavailable(
  product: Product | undefined,
  options?: { isOverride?: boolean; productsReady?: boolean }
): boolean {
  if (options?.isOverride) {
    return false;
  }
  if (product) {
    return product.isActive === false;
  }
  return options?.productsReady === true;
}

/** Simple status label for list view (no date) */
export function useStatusLabel() {
  const { t } = useContent();
  return (order: OrderHistoryItem | OrderDetails) => {
    const labelMap: Record<OrderStatusGroup, string> = {
      [OrderStatusGroup.COMPLETED]: t("order-history", "statusLabel.confirmed"),
      [OrderStatusGroup.CANCELLED]: t("order-history", "statusLabel.cancelled"),
      [OrderStatusGroup.FAILED]: t("order-history", "statusLabel.failed"),
      [OrderStatusGroup.AWAITING_CONFIRMATION]: t(
        "order-history",
        "statusLabel.awaitingConfirmation"
      ),
      [OrderStatusGroup.PROCESSING]: t("order-history", "statusLabel.processing"),
      [OrderStatusGroup.RETURNED]: t("order-history", "statusLabel.returned"),
    };
    return labelMap[order.orderStatusGroup] ?? labelMap[OrderStatusGroup.PROCESSING];
  };
}

export function useStatusText() {
  const { t } = useContent();

  return (order: OrderHistoryItem | OrderDetails) => {
    const statusTextMap = {
      [OrderStatusGroup.COMPLETED]: t("order-history", "statusText.orderDelivered", {
        date: formatDateHumanized(order.deliveryDate),
      }),
      [OrderStatusGroup.CANCELLED]: t("order-history", "statusText.orderCancelled", {
        date: formatDateHumanized(order.cancelledDate),
      }),
      [OrderStatusGroup.FAILED]: t("order-history", "statusText.orderFailed", {
        date: formatDateHumanized(order.orderDate),
      }),
      [OrderStatusGroup.AWAITING_CONFIRMATION]: t(
        "order-history",
        "statusText.awaitingConfirmation"
      ),
      [OrderStatusGroup.PROCESSING]: t("order-history", "statusText.willBeDelivered", {
        date: formatDateHumanized(order.expectedDeliveryDate || order.deliveryDate),
      }),
      [OrderStatusGroup.RETURNED]: t("order-history", "statusText.orderDeliveredAndReturned", {
        date: formatDateHumanized(order.rtoDate),
      }),
    };

    return statusTextMap[order.orderStatusGroup] || statusTextMap[OrderStatusGroup.PROCESSING];
  };
}
