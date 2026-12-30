"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Image from "@/components/ImageWithFallback";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { useGetDealDetails } from "@/apis/cms/cmsApis";
import { DsSkeleton } from "@am92/react-design-system";
import { useContent } from "@/Provider/ContentProvider";
import { analyticsUtils, trackDealClicked, trackDealViewed } from "@/lib/analytics/events";
import { getDealRedirectUrl } from "@/lib/deals";

export default function DealDetailPage() {
  const { t } = useContent();
  const params = useParams();
  // Decode the URL parameter since it's encoded with encodeURIComponent
  const dealId = params?.id ? decodeURIComponent(params.id as string) : undefined;

  const {
    data: deal,
    isFetching: isLoading,
    error,
  } = useGetDealDetails({
    id: dealId || "",
  });

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const didViewRef = useRef(false);

  const dealLink = getDealRedirectUrl(deal ?? {});
  const termsAndConditionsHtml =
    deal?.termsAndConditionsHtml || deal?.termsAndConditions || deal?.terms || "";
  const disclaimer = deal?.disclaimer;
  const hasDisclaimer =
    !!disclaimer && (!!disclaimer.content || !!disclaimer.title || !!disclaimer.description);
  const mainImage = deal?.logo;

  useEffect(() => {
    if (!dealId || !deal) return;
    if (didViewRef.current) return;
    didViewRef.current = true;

    trackDealViewed({
      deal_id: String(dealId),
      deal_name: deal.name,
      has_disclaimer: hasDisclaimer,
      redirect_domain: analyticsUtils.getDomain(dealLink ?? undefined),
    });
  }, [deal, dealId, dealLink, hasDisclaimer]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white">
        <Breadcrumb
          items={[
            { label: t("deals", "breadcrumb.home"), href: "/" },
            { label: t("deals", "breadcrumb.deals"), href: "/deals" },
          ]}
        />
        <main className="page-main-container">
          <div className="space-y-6">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: "300px",
                height: "32px",
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "100%",
                height: "200px",
                borderRadius: "8px",
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: "300px",
                  borderRadius: "8px",
                }}
              />
              <div className="space-y-4">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "80%",
                    height: "28px",
                  }}
                />
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "100%",
                    height: "100px",
                  }}
                />
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "200px",
                    height: "44px",
                    borderRadius: "6px",
                  }}
                />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error || (!isLoading && !deal)) {
    return (
      <div className="min-h-screen bg-white">
        <Breadcrumb
          items={[
            { label: t("deals", "breadcrumb.home"), href: "/" },
            { label: t("deals", "breadcrumb.deals"), href: "/deals" },
          ]}
        />
        <main className="page-main-container flex items-center justify-center">
          <p className="text-base text-[#777777]">{t("deals", "dealDetail.notFound")}</p>
        </main>
      </div>
    );
  }

  if (!deal) {
    return null;
  }

  const handleProceedToBuy = () => {
    // If there's a disclaimer, show the popup
    if (hasDisclaimer) {
      setIsConfirmOpen(true);
    } else {
      // If no disclaimer, directly redirect
      if (!dealLink) return;
      trackDealClicked({ deal_id: String(dealId), deal_name: deal.name, source: "deal_detail" });
      window.open(dealLink, "_blank", "noopener,noreferrer");
    }
  };

  const handleConfirmRedirect = () => {
    if (!dealLink) return;
    setIsConfirmOpen(false);
    trackDealClicked({
      deal_id: String(dealId),
      deal_name: deal.name,
      source: "deal_detail_confirm",
    });
    window.open(dealLink, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-white">
      <Breadcrumb
        items={[
          { label: t("deals", "breadcrumb.home"), href: "/" },
          { label: t("deals", "breadcrumb.deals"), href: "/deals" },
          { label: deal.name || t("deals", "breadcrumb.dealDetails") },
        ]}
      />

      <main className="page-main-container py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
          {/* Left: Deal logo / hero */}
          <div className="relative md:sticky md:top-40 self-start">
            <div className="bg-[#F5F5F5] rounded-lg border border-[#E0E0E0] relative flex items-center justify-center min-h-[280px] md:min-h-[360px]">
              {mainImage ? (
                <div className="w-full max-w-[340px] flex items-center justify-center px-10 py-12">
                  {/* Use regular img if the URL might be external */}
                  {mainImage.startsWith("http") ? (
                    <img
                      src={mainImage}
                      alt={deal.name}
                      className="object-contain max-h-52 w-full"
                    />
                  ) : (
                    <Image
                      src={mainImage}
                      alt={deal.name}
                      width={400}
                      height={260}
                      className="object-contain max-h-52 w-full"
                    />
                  )}
                </div>
              ) : (
                <div className="text-[#777777] text-sm">
                  {t("deals", "dealDetail.noImageAvailable")}
                </div>
              )}
            </div>
          </div>

          {/* Right: Deal information */}
          <div className="flex flex-col gap-5 px-2 md:px-0">
            <h1 className="text-[26px] leading-[34px] md:text-[32px] md:leading-[40px] font-semibold text-[#202124]">
              {deal.name}
            </h1>

            {deal.description && (
              <p className="text-[15px] leading-[24px] md:text-[16px] md:leading-[26px] font-normal text-[#5F6368]">
                {deal.description}
              </p>
            )}

            {dealLink && (
              <div className="max-w-[360px]">
                <Button
                  className="w-full rounded-lg bg-[#97144D] hover:bg-[#bf0f4b] text-white text-[15px] md:text-[16px] font-semibold py-3 md:py-3.5 shadow-sm"
                  onClick={handleProceedToBuy}
                >
                  {t("deals", "dealDetail.proceedToBuy")}
                </Button>
              </div>
            )}

            {termsAndConditionsHtml && (
              <section className="space-y-3 pt-6">
                <h2 className="text-[18px] leading-[26px] md:text-[20px] md:leading-[28px] font-semibold text-[#202124]">
                  {t("deals", "dealDetail.termsAndConditions")}
                </h2>
                <div
                  className="text-[14px] leading-[22px] md:text-[15px] md:leading-[24px] font-normal text-[#5F6368] prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{
                    __html:
                      typeof termsAndConditionsHtml === "string" ? termsAndConditionsHtml : "",
                  }}
                />
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Confirmation dialog - only show if disclaimer exists */}
      {hasDisclaimer && (
        <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
          <DialogContent className="bg-white max-w-[640px] rounded-2xl px-6 py-6 sm:px-10 sm:py-8">
            <DialogHeader className="space-y-3">
              <DialogTitle className="text-[22px] leading-[30px] font-semibold text-[#202124]">
                {disclaimer?.title || t("deals", "dealDetail.disclaimer.title")}
              </DialogTitle>
              <DialogDescription className="text-[14px] leading-[22px] text-[#5F6368] whitespace-pre-line">
                {disclaimer?.content ? (
                  <span
                    dangerouslySetInnerHTML={{
                      __html: disclaimer.content,
                    }}
                  />
                ) : disclaimer?.description ? (
                  <>{disclaimer.description}</>
                ) : (
                  <>
                    {t("deals", "dealDetail.disclaimer.description")}
                    <br />
                    <br />
                    <span
                      dangerouslySetInnerHTML={{
                        __html: t("deals", "dealDetail.disclaimer.content", {
                          siteUrl: "edgerewards.axisbank.co.in",
                        }),
                      }}
                    />
                  </>
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-6 flex flex-col sm:flex-row sm:justify-end gap-3 sm:gap-4">
              <DialogClose asChild>
                <Button
                  variant="outline"
                  className="min-w-1/2 border-[#97144D] text-[#97144D] hover:bg-[#FDF2F7]"
                >
                  {t("deals", "dealDetail.disclaimer.close")}
                </Button>
              </DialogClose>
              <Button
                className="min-w-1/2 bg-[#97144D] hover:bg-[#bf0f4b] text-white"
                onClick={handleConfirmRedirect}
              >
                {t("deals", "dealDetail.disclaimer.accept")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
