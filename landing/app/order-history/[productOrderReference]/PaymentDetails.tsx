"use client";

import { ReactElement } from "react";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { formatAmount, formatPoints } from "@/lib/utils";
import { CurrencyType, OrderDetails } from "@/apis/lms/entities";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { getOrderOverride } from "@/app/order-history/orderHelper";

interface PaymentDetailsProps {
  order: OrderDetails;
}

function PaymentDetails({ order }: PaymentDetailsProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const isOverrideProduct = !!getOrderOverride(order.productName, t);
  const currencyType =
    (order.currencyType as CurrencyType | null | undefined) ??
    activeCurrency ??
    CurrencyType.Points;

  return (
    <div className="pb-5 px-5 md:pt-5 md:px-0 bg-white md:bg-transparent">
      <h3 className="hidden sm:block font-bold text-[18px] text-gray-900 mb-6">
        {t("order-history", "paymentDetails.title")}
      </h3>

      <div className="space-y-4">
        {!isOverrideProduct && (
          <div className="text-[15px] flex justify-between items-center text-gray-600">
            <span>{t("order-history", "paymentDetails.cartTotal")}</span>

            <div className="font-semibold flex items-center gap-1.5 text-gray-900">
              <ActiveCurrencyIcon size={18} currency={currencyType} />
              <span>
                {formatPoints(order.totalPoints)}{" "}
                {t(
                  "common",
                  currencyType === CurrencyType.EDGEMiles ? "currency.miles" : "currency.points"
                )}
              </span>
            </div>
          </div>
        )}

        <div className="text-[15px] flex justify-between items-center text-gray-600">
          <span>
            {t("order-history", "paymentDetails.redeemedPoints", {
              currency: t(
                "common",
                currencyType === CurrencyType.EDGEMiles ? "currency.miles" : "currency.points"
              ),
            })}
          </span>

          <div className="font-semibold flex items-center gap-1.5">
            <ActiveCurrencyIcon size={18} currency={currencyType} />
            <span className="text-[#329D4E]">
              {formatPoints(order.totalPointsUsed)}{" "}
              {t(
                "common",
                currencyType === CurrencyType.EDGEMiles ? "currency.miles" : "currency.points"
              )}
            </span>
          </div>
        </div>

        {!isOverrideProduct && (
          <div className="text-[15px] flex justify-between items-center text-gray-600">
            <span>{t("order-history", "paymentDetails.deliveryCharge")}</span>
            <span className="text-[15px] font-semibold text-[#329D4E]">
              {t("order-history", "paymentDetails.free")}
            </span>
          </div>
        )}

        <hr className="mt-4 mb-4 border-gray-200 border-dashed" />

        <div className="flex justify-between items-center font-bold text-gray-900 text-base">
          <span>{t("order-history", "paymentDetails.totalAmountPaid")}</span>
          <span>{formatAmount(order.totalAmountPaidFormatted)}</span>
        </div>
      </div>
    </div>
  );
}

export default PaymentDetails;
