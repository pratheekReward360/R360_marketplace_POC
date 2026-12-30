"use client";

import React, { useMemo } from "react";
import Image from "@/components/ImageWithFallback";
import { useContent } from "@/Provider/ContentProvider";
import { properPath } from "@/lib/pathUtils";

type HighlightIcon =
  | { type: "image"; src: string; alt: string }
  | { type: "component"; Icon: React.ComponentType<{ className?: string }> };

interface VoucherHighlightsCarouselProps {
  voucherDetails?: {
    validityMonths?: string | number | null;
    redeemType?: string | null;
    clubBrandOffers?: boolean | null;
    reusable?: boolean | null;
    rating?: number | string | null;
    review?: number | string | null;
    [key: string]: any;
  };
}

function isValidString(v: any) {
  if (v === null || v === undefined) return false;
  const s = String(v).trim();
  if (!s) return false;
  if (s.toLowerCase() === "nan") return false;
  return true;
}

const HIGHLIGHT_IMAGES = {
  calendar: "/assets/voucher-highlights/calendar.png",
  coupon: "/assets/voucher-highlights/coupon.png",
  percent: "/assets/voucher-highlights/percent.png",
  reusable: "/assets/voucher-highlights/reusable.png",
} as const;

export default function VoucherHighlightsCarousel({
  voucherDetails,
}: VoucherHighlightsCarouselProps) {
  const { t } = useContent();

  const items = useMemo(() => {
    const vd = voucherDetails || {};

    const highlights: Array<{
      icon: HighlightIcon;
      html: string;
      isNegative?: boolean;
    }> = [];

    // Validity
    const validityMonths = Number(vd.validityMonths) || 0;
    if (validityMonths > 0) {
      const monthLabel =
        validityMonths === 1
          ? t("voucher-redemption", "voucherDetail.validForMonth")
          : t("voucher-redemption", "voucherDetail.validForMonths");
      const template = t("voucher-redemption", "voucherDetail.validFor");
      const html =
        template
          ?.replace(/{months}/g, String(validityMonths))
          ?.replace(/{monthLabel}/g, monthLabel) ||
        `Valid for <br /> ${validityMonths} ${monthLabel}`;
      highlights.push({
        icon: {
          type: "image",
          src: HIGHLIGHT_IMAGES.calendar,
          alt: t("voucher-redemption", "voucherDetail.validForMonths") || "Validity",
        },
        html,
      });
    }

    // Redeem Type
    const redeemType = vd.redeemType ?? "both";
    const redeemHtml =
      redeemType === "online"
        ? t("voucher-redemption", "voucherDetail.redeemOnline")
        : redeemType === "offline"
          ? t("voucher-redemption", "voucherDetail.redeemInStore")
          : t("voucher-redemption", "voucherDetail.redeemOnlineOrInstore");
    if (redeemHtml) {
      highlights.push({
        icon: {
          type: "image",
          src: HIGHLIGHT_IMAGES.coupon,
          alt: "Redeem",
        },
        html: redeemHtml,
      });
    }

    // Club Brand Offers
    if (vd.clubBrandOffers !== undefined && vd.clubBrandOffers !== null) {
      highlights.push({
        icon: {
          type: "image",
          src: HIGHLIGHT_IMAGES.percent,
          alt: "Offers",
        },
        html: vd.clubBrandOffers
          ? t("voucher-redemption", "voucherDetail.clubWithBrandOffers")
          : t("voucher-redemption", "voucherDetail.cannotClubWithBrandOffers"),
        isNegative: !vd.clubBrandOffers,
      });
    }

    // Reusable
    if (vd.reusable !== undefined && vd.reusable !== null) {
      highlights.push({
        icon: {
          type: "image",
          src: HIGHLIGHT_IMAGES.reusable,
          alt: "Reusable",
        },
        html: vd.reusable
          ? t("voucher-redemption", "voucherDetail.reusableTillBalance")
          : t("voucher-redemption", "voucherDetail.oneTimeUse"),
        isNegative: !vd.reusable,
      });
    }

    return highlights;
  }, [voucherDetails, t]);

  if (!items.length) return null;

  return (
    <div className="w-full mt-4 mx-auto md:mx-0">
      <div className="flex flex-wrap items-start gap-1 py-2">
        {items.map((it, idx) => (
          <div
            key={idx}
            className="flex flex-col items-start gap-3 w-[80px] lg:w-[120px] flex-shrink-0"
          >
            <span className="relative inline-flex items-center justify-center w-8 h-8">
              {it.icon.type === "image" ? (
                <Image
                  src={properPath(it.icon.src)}
                  alt={it.icon.alt}
                  width={32}
                  height={32}
                  className="w-8 h-8 object-contain"
                />
              ) : (
                <it.icon.Icon className="w-8 h-8 text-black" />
              )}
              {it.isNegative && (
                <span
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                  aria-hidden
                >
                  <span className="block w-[150%] h-0.5 bg-black rotate-[-45deg]" />
                </span>
              )}
            </span>
            <span
              className="text-sm font-medium text-black break-words"
              dangerouslySetInnerHTML={{ __html: it.html }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
