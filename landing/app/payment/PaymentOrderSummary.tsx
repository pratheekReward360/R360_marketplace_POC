"use client";

import React, { ReactElement } from "react";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { cn, formatAmount, formatPoints } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { CartPointsInfo } from "@/apis/lms/entities";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetCart } from "@/apis/lms/cartApis";
import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import Image from "@/components/ImageWithFallback";
import { properPath } from "@/lib/pathUtils";
import { useIsMobile } from "@/hooks/use-mobile";

interface PaymentOrderSummaryProps {
  pointsInfo: CartPointsInfo;
  pointsToRedeem: number;
  className?: string;
}

function PaymentOrderSummary({
  pointsInfo,
  pointsToRedeem,
  className,
}: PaymentOrderSummaryProps): ReactElement {
  const { t } = useContent();
  const isMobile = useIsMobile();
  const { activeCurrency } = useActiveCurrency();

  const { data: cart } = useGetCart({
    currencyType: activeCurrency,
  });

  const { data: cartProducts } = useGetProductsByIds(cart ? Array.from(cart.keys()) : []);

  const cartTotalAmount = pointsInfo.cartTotalAmountFormatted;
  const cartTotalPoints = pointsInfo.cartTotalPoints;
  const deliveryCharge = pointsInfo.deliveryCharge ?? 0;
  const balancePayable = pointsInfo.totalPayableAmountFormatted;
  const totalPayablePoints = cartTotalPoints;
  const items = (cartProducts ?? []).filter((product) => cart?.has(product.productId));

  return (
    <div className={cn("flex flex-col gap-4 text-sm", className)}>
      {!isMobile && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">
              {t("payment", "orderSummary.totalPayableTitle")}
            </h2>
            <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
              <ActiveCurrencyIcon size={20} currency={pointsInfo.currencyType} />
              <span>{formatPoints(totalPayablePoints)}</span>
            </div>
          </div>

          {/* Charges */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">
                {t("payment", "orderSummary.taxesAndFees")}
              </span>
              <span className="font-semibold text-green-600">{formatAmount(0)}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">
                {t("payment", "orderSummary.deliveryCharge")}
              </span>
              <span
                className={cn(
                  "font-semibold",
                  deliveryCharge === 0 ? "text-green-600" : "text-gray-900"
                )}
              >
                {deliveryCharge === 0
                  ? t("payment", "orderSummary.free")
                  : formatAmount(deliveryCharge)}
              </span>
            </div>
          </div>

          {/* Divider */}
          <div className="my-3 border-b border-dashed border-gray-200" />

          {/* Item summary */}
          <div className="space-y-3">
            <h3 className="text-[16px] font-bold leading-5 tracking-[0.16px] text-[#282828]">
              {t("payment", "orderSummary.itemSummaryTitle")}
            </h3>

            <ul className="space-y-3 list-disc pl-5">
              {items.length > 0 ? (
                items.map((product) => {
                  const cartItem = cart?.get(product.productId);
                  const quantity = cartItem?.quantity ?? 1;

                  return (
                    <li key={product.productId} className="w-full text-gray-400">
                      <span className="text-[14px] font-normal leading-5 tracking-[0.24px] text-[#282828]">
                        {product.name}
                        {quantity > 1 ? (
                          <span className="ml-1 font-bold text-gray-900">x {quantity} Qty</span>
                        ) : (
                          ""
                        )}
                      </span>
                    </li>
                  );
                })
              ) : (
                <li className="list-none -ml-5">
                  <p className="text-sm text-gray-800">
                    {t("payment", "orderSummary.itemSummaryFallback", {
                      amount: formatAmount(cartTotalAmount),
                    })}
                  </p>
                </li>
              )}
            </ul>
          </div>

          <div className="border-b border-dashed border-gray-200" />
        </>
      )}

      <div className={cn("flex items-center justify-center gap-3", !isMobile && "mt-6")}>
        <Image
          src={properPath("/assets/payment_secure.png")}
          alt={t("payment", "orderSummary.secureRedemptions")}
          width={32}
          height={32}
        />
        <span className="text-[14px] font-normal leading-5 tracking-[0.24px] text-[#6E6E6E]">
          {t("payment", "orderSummary.secureRedemptions")}
        </span>
      </div>

      <div className="sr-only">
        <span>{t("payment", "orderSummary.balancePayable")}</span>
        <span>{formatAmount(balancePayable)}</span>
      </div>
    </div>
  );
}

export default PaymentOrderSummary;
