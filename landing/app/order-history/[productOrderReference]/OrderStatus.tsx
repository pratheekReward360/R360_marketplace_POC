"use client";

import React, { ComponentType, ReactElement } from "react";
import { Check, PackageCheck, PackageX, Truck, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { OrderDetails, OrderStatusGroup } from "@/apis/lms/entities";
import { formatDateHumanized } from "@/lib/dateUtils";
import { useContent } from "@/Provider/ContentProvider";

interface OrderStatusProps {
  order: OrderDetails;
}

function OrderStatus({ order }: OrderStatusProps): ReactElement {
  const { t } = useContent();
  const isPlaced = !!order.orderDate;
  const isDelivered = order.orderStatusGroup === OrderStatusGroup.COMPLETED;
  const isShipped = !!order.dispatchedDate || isDelivered;
  const isCancelled =
    order.orderStatusGroup === OrderStatusGroup.CANCELLED || !!order.cancelledDate;
  const isReturned = order.orderStatusGroup === OrderStatusGroup.RETURNED;

  return (
    <div className="px-5 pt-5 lg:px-0 flex flex-col gap-5 border-t border-gray-200 lg:border-t-0">
      <h2 className="font-lato font-bold text-base md:text-lg leading-6 tracking-[0.24px] align-middle">
        {t("order-history", "orderStatus.title")}
      </h2>

      <div className="relative flex justify-between items-center">
        <StatusItem
          Icon={PackageCheck}
          label={t("order-history", "orderStatus.placed")}
          isActive={isPlaced}
        />

        {isCancelled ? (
          <StatusItem
            Icon={PackageX}
            label={t("order-history", "orderStatus.cancelled")}
            isActive
          />
        ) : (
          <StatusItem
            Icon={Truck}
            label={t("order-history", "orderStatus.shipped")}
            isActive={isShipped}
          />
        )}

        <StatusItem
          Icon={Check}
          label={t("order-history", "orderStatus.delivered")}
          isActive={isDelivered}
        />

        {isReturned && (
          <StatusItem Icon={Undo2} label={t("order-history", "orderStatus.returned")} isActive />
        )}

        <div className="flex items-center absolute top-5 left-5 right-5 transform -translate-y-1/2 gap-0 flex-1">
          <div
            className={cn("h-1 flex-1", isShipped || isCancelled ? "bg-black" : "bg-neutral-100")}
          />

          <div className={cn("h-1 flex-1", isDelivered ? "bg-black" : "bg-neutral-100")} />

          {isReturned && <div className="h-1 flex-1 bg-black" />}
        </div>
      </div>

      {(() => {
        if (isReturned && order.rtoDate) {
          return (
            <div className="pb-5 border-b border-gray-200">
              <p className="font-lato font-normal text-xs md:text-sm leading-5 tracking-[0.24px] align-middle text-neutral-700">
                {t("order-history", "orderStatus.returnedOn", {
                  date: formatDateHumanized(order.rtoDate),
                })}
              </p>
            </div>
          );
        }
        if (isCancelled && order.cancelledDate) {
          return (
            <div className="pb-5 border-b border-gray-200">
              <p className="font-lato font-normal text-xs md:text-sm leading-5 tracking-[0.24px] align-middle text-neutral-700">
                {t("order-history", "orderStatus.cancelledOn", {
                  date: formatDateHumanized(order.cancelledDate),
                })}
              </p>
            </div>
          );
        }
        if (isDelivered && order.deliveryDate) {
          return (
            <div className="pb-5 border-b border-gray-200">
              <p className="font-lato font-normal text-xs md:text-sm leading-5 tracking-[0.24px] align-middle text-neutral-700">
                {t("order-history", "orderStatus.deliveredOn", {
                  date: formatDateHumanized(order.deliveryDate),
                })}
              </p>
            </div>
          );
        }
        if (isShipped && order.dispatchedDate) {
          return (
            <div className="pb-5 border-b border-gray-200">
              <p className="font-lato font-normal text-xs md:text-sm leading-5 tracking-[0.24px] align-middle text-neutral-700">
                {t("order-history", "orderStatus.shippedOn", {
                  date: formatDateHumanized(order.dispatchedDate),
                })}
              </p>
            </div>
          );
        }
        if (!isCancelled && !isShipped && order.expectedShippingDate) {
          return (
            <div className="pb-5 border-b border-gray-200">
              <p className="font-lato font-normal text-xs md:text-sm leading-5 tracking-[0.24px] align-middle text-neutral-700">
                {t("order-history", "orderStatus.expectedToShip", {
                  date: formatDateHumanized(order.expectedShippingDate),
                })}
              </p>
            </div>
          );
        }
        if (isPlaced && order.orderDate) {
          return (
            <div className="pb-5 border-b border-gray-200">
              <p className="font-lato font-normal text-xs md:text-sm leading-5 tracking-[0.24px] align-middle text-neutral-700">
                {t("order-history", "orderStatus.placedOn", {
                  date: formatDateHumanized(order.orderDate),
                })}
              </p>
            </div>
          );
        }
        return null;
      })()}
    </div>
  );
}

interface StatusItemProps {
  Icon: ComponentType<any>;
  label: string;
  isActive: boolean;
}

function StatusItem({ Icon, label, isActive }: StatusItemProps): ReactElement {
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={cn(
          "size-10 rounded-full flex items-center justify-center relative z-10",
          isActive ? "bg-black text-white" : "bg-neutral-100"
        )}
      >
        <Icon className={"size-6"} />
      </div>

      <span className={"text-sm font-semibold"}>{label}</span>
    </div>
  );
}

export default OrderStatus;
