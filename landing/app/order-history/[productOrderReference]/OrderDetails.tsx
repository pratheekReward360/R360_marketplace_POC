"use client";

import { ReactElement, ReactNode } from "react";
import { cn, formatPoints } from "@/lib/utils";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { CurrencyType, OrderDetails } from "@/apis/lms/entities";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";

interface OrderDetailsComponentProps {
  order: OrderDetails;
  product?: Product | null;
}

function OrderDetailsComponent({ order, product }: OrderDetailsComponentProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const currencyType =
    (order.currencyType as CurrencyType | null | undefined) ??
    activeCurrency ??
    CurrencyType.Points;
  const isMeaningfulValue = (value: string | undefined | null): boolean => {
    if (value === undefined || value === null) {
      return false;
    }

    const normalized = value.trim().toLowerCase();
    return normalized !== "" && normalized !== "null" && normalized !== "undefined";
  };

  const displayAddressName = isMeaningfulValue(order.shippingAddressLine1)
    ? order.shippingAddressLine1!.trim()
    : "";

  const addressDetails = [order.shippingAddressLine2, order.shippingAddressLine3]
    .filter(isMeaningfulValue)
    .map((part) => part!.trim())
    .join(", ");

  const locationDetails = [
    order.shippingCity,
    order.shippingState,
    order.shippingPinCode,
    order.shippingCountry,
  ]
    .filter(isMeaningfulValue)
    .map((part) => part!.trim())
    .join(", ");

  const displayAddressDetails = [addressDetails, locationDetails].filter(Boolean).join(" - ");

  const hasValidAddress =
    product?.productType !== ProductType.digital_voucher &&
    order.productType !== 2 &&
    Boolean(displayAddressName || displayAddressDetails);

  return (
    <div className="p-5 lg:px-0 flex flex-col gap-5 border-b md:border-b-0 border-gray-100 pb-6">
      <DetailsRow label={t("order-history", "orderDetails.orderReference")}>
        {order.productOrderReference}
      </DetailsRow>

      <DetailsRow label={t("order-history", "orderDetails.itemCode")}>{order.productID}</DetailsRow>

      {order.customerEmail && (
        <DetailsRow label={t("order-history", "orderDetails.email")}>
          {order.customerEmail}
        </DetailsRow>
      )}

      {order.customerPhoneNumber && (
        <DetailsRow label={t("order-history", "orderDetails.phone")}>
          {order.customerPhoneNumber}
        </DetailsRow>
      )}

      {hasValidAddress && (
        <DetailsRow
          label={t("order-history", "orderDetails.shippedAddress")}
          classNames={{ value: "flex flex-col text-right items-end" }}
        >
          {displayAddressName && <p>{displayAddressName}</p>}
          {displayAddressDetails && (
            <p className="truncate max-w-[200px] md:max-w-[280px]" title={displayAddressDetails}>
              {displayAddressDetails}
            </p>
          )}
        </DetailsRow>
      )}

      <DetailsRow label={t("order-history", "orderDetails.paymentMode")}>
        {t(
          "common",
          currencyType === CurrencyType.EDGEMiles || String(currencyType).toLowerCase() === "miles"
            ? order.amountPaid > 0
              ? "currency.milesPay"
              : "currency.miles"
            : order.amountPaid > 0
              ? "currency.pointsPay"
              : "currency.points"
        )}
      </DetailsRow>

      <DetailsRow
        label={t("order-history", "orderDetails.pointsUsed", {
          currency: t(
            "common",
            currencyType === CurrencyType.EDGEMiles ? "currency.miles" : "currency.points"
          ),
        })}
        classNames={{ value: "flex gap-1.5 items-center justify-end text-gray-900" }}
      >
        <ActiveCurrencyIcon size={18} currency={currencyType} />
        <p>
          {formatPoints(order.pointsUsed)}{" "}
          {t(
            "common",
            currencyType === CurrencyType.EDGEMiles ? "currency.miles" : "currency.points"
          )}
        </p>
      </DetailsRow>
    </div>
  );
}

interface DetailsRowProps {
  label: string;
  children: string | ReactNode;
  classNames?: { wrapper?: string; value?: string };
}

function DetailsRow({ label, children, classNames }: DetailsRowProps): ReactElement {
  return (
    <div
      className={cn("flex justify-between items-start gap-4 flex-1 min-w-0", classNames?.wrapper)}
    >
      <span className="text-[15px] font-medium text-gray-500 shrink-0">{label}</span>

      <div
        className={cn(
          "text-right text-[15px] font-medium text-gray-900 min-w-0 break-words",
          classNames?.value
        )}
      >
        {children}
      </div>
    </div>
  );
}

export default OrderDetailsComponent;
