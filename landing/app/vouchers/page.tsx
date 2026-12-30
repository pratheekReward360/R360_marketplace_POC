"use client";

import React, { useEffect } from "react";
import Image from "@/components/ImageWithFallback";
import { VoucherFAQ } from "@/components/frequentlyAskedQuestions";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { VoucherCategoryTabs } from "@/components/VoucherCategoryTabs";
import { useContent } from "@/Provider/ContentProvider";
import { trackVouchersViewed } from "@/lib/analytics/events";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { useGetVoucherPageContent } from "@/apis/cms/cmsApis";
import DiscoverProducts from "./DiscoverProducts";
import { useRouter } from "next/navigation";

function normalizeBannerLink(link: string | null | undefined): string | null {
  if (!link) return null;
  const trimmed = link.trim();
  return trimmed || null;
}

function isAbsoluteUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

const VoucherPage = () => {
  const { t } = useContent();
  const router = useRouter();
  const { data: voucherPageContent } = useGetVoucherPageContent();
  const bannerLinkFromConfig = t("voucher-redemption", "voucherPage.bannerLink");
  const bannerLink = normalizeBannerLink(
    typeof bannerLinkFromConfig === "string" ? bannerLinkFromConfig : null
  );

  useEffect(() => {
    trackVouchersViewed({ source: "vouchers_page" });
  }, []);

  const navigateToBannerLink = () => {
    if (!bannerLink) return;

    if (isAbsoluteUrl(bannerLink)) {
      window.location.href = bannerLink;
      return;
    }

    const path = bannerLink.startsWith("/") ? bannerLink : `/${bannerLink}`;
    router.push(path);
  };

  const bannerInteractionProps = bannerLink
    ? {
        role: "link" as const,
        tabIndex: 0,
        onClick: navigateToBannerLink,
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigateToBannerLink();
          }
        },
      }
    : {};

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("voucher-redemption", "voucherPage.breadcrumb.home"), href: "/" },
          { label: t("voucher-redemption", "voucherPage.breadcrumb.vouchers") },
        ]}
      />

      <main className="page-main-container flex flex-col gap-4">
        {/* Banner section using svg image*/}
        <div
          className={`relative w-full h-63 hidden md:block${bannerLink ? " cursor-pointer" : ""}`}
          {...bannerInteractionProps}
        >
          {/* Desktop Banner */}
          {voucherPageContent?.mainBannerImage ? (
            <Image
              src={voucherPageContent.mainBannerImage}
              alt={t("voucher-redemption", "voucherPage.bannerAlt")}
              fill
            />
          ) : null}
        </div>

        <div
          className={`relative w-full min-h-40 block md:hidden overflow-hidden${bannerLink ? " cursor-pointer" : ""}`}
          {...bannerInteractionProps}
        >
          {/* Mobile Banner */}
          {voucherPageContent?.mobileBannerImage ? (
            <Image
              src={voucherPageContent.mobileBannerImage}
              alt={t("voucher-redemption", "voucherPage.mobileBannerAlt")}
              fill
            />
          ) : null}
        </div>

        <VoucherCategoryTabs />

        <div className="mt-8 md:mt-12">
          <VoucherFAQ />
        </div>
      </main>

      <DiscoverProducts />

      <ScrollToTopButton />
    </div>
  );
};

export default VoucherPage;
