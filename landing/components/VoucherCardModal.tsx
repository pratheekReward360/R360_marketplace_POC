"use client";

import React from "react";
import { DialogContent, DialogRoot, DialogTitle } from "@/components/ui/dialog";
import { useGetVoucherProductDetails } from "@/apis/cms/cmsApis";
import VoucherCardView from "./VoucherCardView";
import VoucherRedemptionComponent from "@/app/vouchers/[uuid]/[slug]/VoucherRedemptionComponent";
import { DsSkeleton } from "@am92/react-design-system";
import { Button } from "@/components/ui/button";
import { LmsErrorResponse, OrderStatusGroup } from "@/apis/lms/entities";
import { useResendVoucher } from "@/apis/lms/orderApis";
import { AxiosError } from "axios";
import { toast } from "@/lib/toast";
import { useContent } from "@/Provider/ContentProvider";
import ProductUnavailableOverlay from "@/components/ProductUnavailableOverlay";

interface VoucherCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productUuid?: string;
  productName?: string;
  lmsProductId?: string;
  orderStatusGroup?: OrderStatusGroup;
  productOrderReference?: string;
  voucherDetails?: string | null;
  forceUnavailable?: boolean;
}

export default function VoucherCardModal({
  open,
  onOpenChange,
  productUuid,
  lmsProductId,
  orderStatusGroup,
  productOrderReference,
  voucherDetails,
  forceUnavailable = false,
}: VoucherCardModalProps) {
  const { t } = useContent();

  const { data: voucherProduct, isFetching } = useGetVoucherProductDetails({
    uuid: productUuid,
    lmsProductId,
  });

  const { mutateAsync: resendVoucher, isPending: isResendingVoucher } = useResendVoucher();

  const handleResendVoucher = async () => {
    if (!productOrderReference) {
      return;
    }

    try {
      await resendVoucher({ productOrderReference });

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
  };

  const isProductMissing = !voucherProduct;
  const isUnavailable = forceUnavailable || voucherProduct?.isActive === false || isProductMissing;
  const hasRedemptionContent = !!(
    voucherProduct?.howToUse ||
    voucherProduct?.terms ||
    voucherProduct?.helpline
  );

  const resendSection =
    orderStatusGroup === OrderStatusGroup.COMPLETED ? (
      <div className="mt-5 bg-white p-3 sm:p-4 border border-neutral-200 rounded-lg flex items-center gap-3 sm:gap-4">
        <span className="text-sm sm:text-base">{t("order-history", "resendVoucher.text")}</span>
        <Button
          size="sm"
          className="shrink-0 md:h-auto md:px-6 md:py-3 md:text-base"
          onClick={handleResendVoucher}
          disabled={isResendingVoucher}
        >
          {t("order-history", "resendVoucher.button")}
        </Button>
      </div>
    ) : null;

  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="bg-white p-0 gap-0 w-full max-w-[calc(100vw-2rem)] sm:max-w-[864px] sm:w-[864px] max-h-[90dvh] md:h-[572px] flex flex-col md:flex-row overflow-y-auto md:overflow-hidden overscroll-contain"
        showCloseButton={true}
      >
        <DialogTitle className="sr-only">Voucher Details</DialogTitle>
        {/* Left Panel - Voucher Card area (432px width, card 288x376, rest blank) */}
        <div className="flex-shrink-0 w-full md:w-[432px] bg-[#F5F5F5] flex flex-col items-center justify-center p-4 md:min-h-0">
          {isFetching ? (
            <div className="w-full max-w-[288px] aspect-[288/376]">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "12px",
                }}
              />
            </div>
          ) : voucherProduct ? (
            <>
              <VoucherCardView
                voucherProduct={voucherProduct}
                voucherDetails={voucherDetails}
                forceUnavailable={isUnavailable}
              />
              {resendSection}
            </>
          ) : (
            <>
              <div className="relative w-full max-w-[288px] aspect-[288/376] rounded-xl bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)] overflow-hidden flex flex-col">
                <div className="p-4 flex flex-col items-center flex-1 min-h-0 justify-center">
                  <div className="relative w-full max-w-[180px] md:max-w-[220px] aspect-square bg-[#F7F8FA] border border-gray-200 rounded-md overflow-hidden">
                    <ProductUnavailableOverlay />
                  </div>
                </div>
              </div>
              {resendSection}
            </>
          )}
        </div>

        <div className="w-full md:flex-1 md:w-[432px] flex flex-col md:min-h-0 md:overflow-y-auto p-6 md:p-8">
          {isFetching ? (
            <div className="space-y-4">
              <DsSkeleton variant="text" sx={{ width: "60%", height: 24 }} />
              <DsSkeleton
                variant="rectangular"
                sx={{ width: "100%", height: 120, borderRadius: 1 }}
              />
            </div>
          ) : hasRedemptionContent && voucherProduct ? (
            <VoucherRedemptionComponent voucherProduct={voucherProduct} variant="modal" />
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-neutral-500 text-sm">
                {isProductMissing
                  ? t("common", "messages.productUnavailable")
                  : "No additional redemption details available."}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </DialogRoot>
  );
}
