"use client";

import React, { useState } from "react";
import Image from "@/components/ImageWithFallback";
import { Eye } from "lucide-react";
import { useContent } from "@/Provider/ContentProvider";
import { ProductDetails } from "@/common/cmsEntities/productEntities";
import { mediaBestFormatUrl } from "@/lib/cms/strapiAdapter";
import ProductUnavailableOverlay from "@/components/ProductUnavailableOverlay";

interface VoucherCardViewProps {
  voucherProduct: ProductDetails;
  voucherDetails?: string | null;
  forceUnavailable?: boolean;
}

export default function VoucherCardView({
  voucherProduct,
  voucherDetails,
  forceUnavailable = false,
}: VoucherCardViewProps) {
  const { t } = useContent();
  const [showDetails, setShowDetails] = useState(false);

  const voucherImageUrl = mediaBestFormatUrl(voucherProduct?.primaryImage, "large");
  const mrp = voucherProduct?.lmsProductInfo?.mrp;
  const name = voucherProduct?.displayName ?? voucherProduct?.name;
  const isUnavailable =
    forceUnavailable ||
    voucherProduct?.isActive === false ||
    !!voucherProduct?.lmsProductInfo?.isUnavailable;

  return (
    <div className="relative w-full max-w-[288px] aspect-[288/376] rounded-xl bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)] overflow-hidden flex flex-col">
      <div className="p-4 flex flex-col items-center flex-1 min-h-0 overflow-y-auto">
        {voucherImageUrl ? (
          <div className="relative w-full max-w-[180px] md:max-w-[220px] aspect-square bg-white border border-gray-200 rounded-md p-4 flex items-center justify-center overflow-hidden">
            <Image
              src={voucherImageUrl}
              alt={name || "Voucher"}
              width={320}
              height={320}
              className="object-contain w-full h-full"
            />
            {isUnavailable && <ProductUnavailableOverlay />}
          </div>
        ) : isUnavailable ? (
          <div className="relative w-full max-w-[180px] md:max-w-[220px] aspect-square bg-[#F7F8FA] border border-gray-200 rounded-md overflow-hidden">
            <ProductUnavailableOverlay />
          </div>
        ) : null}

        {mrp && (
          <>
            <p className="mt-4 text-sm text-gray-500 uppercase tracking-wide">
              {t("voucher-redemption", "voucherDetail.voucherValue")}
            </p>
            <div className="mt-2 text-2xl md:text-3xl font-extrabold leading-none">
              ₹{mrp.toLocaleString("en-IN")}
            </div>
          </>
        )}

        {showDetails && voucherDetails && (
          <div className="mt-4 w-full p-3 bg-gray-50 rounded-lg text-sm font-mono break-all">
            {voucherDetails}
          </div>
        )}

        {voucherDetails && (
          <div className="mt-6 w-full">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#A11450] hover:bg-[#8a1647] text-white text-sm font-medium transition-colors"
            >
              <Eye className="size-4" />
              {showDetails
                ? t("voucher-redemption", "voucherDetail.hideDetails")
                : t("voucher-redemption", "voucherDetail.showDetails")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
