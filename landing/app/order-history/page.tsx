"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Info,
  Loader2,
  ChevronDown,
  ChevronLeft,
  Download,
  Mail,
} from "lucide-react";
import { RiCustomerService2Line } from "@remixicon/react";
import { useGetOrdersInfinite } from "@/apis/lms/orderApis";
import { formatOrderDateShort, isWithinSevenDays } from "@/lib/dateUtils";

import { useGetProductsByIds } from "@/apis/cms/cmsApis";
import { DsSkeleton } from "@am92/react-design-system";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { keyBy } from "es-toolkit";
import Image from "@/components/ImageWithFallback";
import ProductUnavailableOverlay from "@/components/ProductUnavailableOverlay";
import {
  getStatusIcon,
  useStatusText,
  getProductDisplayName,
  getProductImage,
  getOrderOverride,
  isCmsProductUnavailable,
} from "@/app/order-history/orderHelper";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useContent } from "@/Provider/ContentProvider";
import { Button } from "@/components/ui/button";
import { properPath } from "@/lib/pathUtils";
import { downloadBlob } from "@/lib/downloadFile";
import { OrderStatusGroup } from "@/apis/lms/entities";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { useGetContactUsContent } from "@/apis/cms/cmsApis";
import { ProseContentSkeleton } from "@/components/ProseContentSkeleton";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { DialogContent, DialogRoot, DialogTitle } from "@/components/ui/dialog";
import { VoucherFAQ } from "@/components/frequentlyAskedQuestions";

interface ContactInfoItem {
  type: "email" | "mobile";
  value: string;
}

interface ContactInfo {
  items: ContactInfoItem[];
}

function extractContactInfo(html: string): ContactInfo {
  const fallback: ContactInfo = {
    items: [],
  };
  if (!html) return fallback;
  if (typeof window === "undefined") return fallback;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    const allText = doc.body.textContent ?? "";

    const emailLink = Array.from(doc.querySelectorAll("a")).find((link) => {
      const text = link.textContent?.trim() ?? "";
      const href = link.getAttribute("href") ?? "";
      return (
        /^mailto:/i.test(href) ||
        /@/.test(text) ||
        /support|contact/i.test(text) ||
        /support|contact/i.test(href)
      );
    });

    const emailValue = (
      emailLink?.textContent?.trim() ||
      emailLink?.getAttribute("href")?.replace(/^mailto:/i, "") ||
      ""
    ).replace(/\s+/g, " ");

    const phoneMatch = allText.match(
      /(\+?\d[\d\s\-()]{8,}\d(?:\s*\|\s*\+?\d[\d\s\-()]{8,}\d)+|\+?\d[\d\s\-()]{8,}\d)/m
    );
    const phoneValue = phoneMatch?.[0]?.replace(/\s+/g, " ").trim() ?? "";

    const items: ContactInfoItem[] = [];
    if (emailValue) items.push({ type: "email", value: emailValue });
    if (phoneValue) items.push({ type: "mobile", value: phoneValue });

    return { items };
  } catch (error) {
    return fallback;
  }
}

const MIN_FILTERED_COUNT = 20;

const OrderHistoryPage = () => {
  const { t } = useContent();
  const showDownloadOnMobile = t("common", "showDownloadOnMobile") === "true";
  const getStatusText = useStatusText();
  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<OrderStatusGroup | undefined>();
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const tabOptions = [
    { value: undefined, label: t("order-history", "tabs.all") },
    { value: OrderStatusGroup.COMPLETED, label: t("order-history", "tabs.completed") },
    { value: OrderStatusGroup.PROCESSING, label: t("order-history", "tabs.processing") },
    { value: OrderStatusGroup.CANCELLED, label: t("order-history", "tabs.cancelled") },
    { value: OrderStatusGroup.RETURNED, label: t("order-history", "tabs.returned") },
  ];

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetching, isError } =
    useGetOrdersInfinite({
      currencyType: activeCurrency,
    });

  const allOrders = (data?.pages.flat() ?? []).map((it) => it.values).flat();
  const {
    data: orderProducts,
    isFetching: isFetchingProducts,
    isFetched: isProductsFetched,
  } = useGetProductsByIds(allOrders.length > 0 ? allOrders.map((it) => it.productId) : [], {
    includeInactive: true,
  });

  const breadcrumbItems = [
    { label: t("order-history", "breadcrumb.home"), href: "/" },
    { label: t("order-history", "breadcrumb.orderHistory") },
  ];

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0, rootMargin: "0px 0px 300px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore, hasNextPage]);

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;

    const handleScroll = () => {
      const sentinel = sentinelRef.current;
      if (!sentinel) return;
      const rect = sentinel.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 400) {
        loadMore();
      }
    };

    const raf = { id: 0 };
    const throttledScroll = () => {
      if (raf.id) return;
      raf.id = requestAnimationFrame(() => {
        handleScroll();
        raf.id = 0;
      });
    };

    window.addEventListener("scroll", throttledScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", throttledScroll);
      if (raf.id) cancelAnimationFrame(raf.id);
    };
  }, [loadMore, hasNextPage, isFetchingNextPage]);

  const filteredOrders =
    activeTab === undefined
      ? allOrders
      : allOrders.filter((order) => order.orderStatusGroup === activeTab);

  useEffect(() => {
    if (
      activeTab !== undefined &&
      filteredOrders.length < MIN_FILTERED_COUNT &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isFetching &&
      !isError
    ) {
      fetchNextPage();
    }
  }, [
    activeTab,
    filteredOrders.length,
    hasNextPage,
    isFetchingNextPage,
    isFetching,
    isError,
    fetchNextPage,
  ]);

  const isInitialLoad = allOrders.length === 0 && isFetching;

  const {
    data: contactData,
    isLoading: isContactLoading,
    isError: isContactError,
    error: contactError,
  } = useGetContactUsContent();
  const productIdToProduct = keyBy(orderProducts || [], (it) => it.productId);

  const contactInfo = React.useMemo(
    () => extractContactInfo(contactData?.html ?? ""),
    [contactData?.html]
  );

  const handleDownload = useCallback(() => {
    if (filteredOrders.length === 0) return;
    const csvRows = [
      ["Order Reference", "Product", "Status", "Placed On"],
      ...filteredOrders.map((order) => [
        order.productOrderReference,
        getProductDisplayName(productIdToProduct[order.productId]?.name || order.productName, t) ||
          "",
        getStatusText(order),
        formatOrderDateShort(order.orderDate).toUpperCase(),
      ]),
    ];
    const csv = csvRows
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n");

    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "order-history.csv");
  }, [filteredOrders, getStatusText, productIdToProduct, t]);

  if (isInitialLoad || (isFetchingProducts && allOrders.length === 0)) {
    return (
      <div className="min-h-screen">
        <div className="hidden lg:block">
          <Breadcrumb items={breadcrumbItems} />
        </div>
        <div className="lg:hidden flex items-center p-4 bg-[#F8F9FA] border-b border-gray-100">
          <Link href="/" className="flex items-center gap-2">
            <div className="size-8 bg-white rounded-full flex justify-center items-center font-bold shadow-sm">
              <ChevronLeft className="size-5 text-gray-900 ml-[-2px]" />
            </div>
            <span className="font-bold text-gray-900 ml-1 text-base tracking-wide">
              {t("order-history", "breadcrumb.orderHistory")}
            </span>
          </Link>
        </div>
        <div className="page-main-container w-container-responsive">
          <div className="flex justify-between items-center mb-6 mt-4 lg:mt-0">
            <h1 className="text-xl lg:text-[22px] font-bold text-gray-900 whitespace-nowrap">
              {t("order-history", "breadcrumb.orderHistory")}
            </h1>
            <div className="flex gap-4 items-center">
              <div className="relative">
                <button className="border border-gray-300 bg-white rounded flex items-center justify-between text-sm w-[70px] px-3 py-1.5 font-medium">
                  {t("order-history", "tabs.all")} <ChevronDown className="size-4 text-gray-600" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col bg-white border border-gray-200 rounded-md p-4 md:p-5 gap-4"
              >
                <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                  <DsSkeleton
                    variant="circular"
                    animation="wave"
                    sx={{ width: 20, height: 20, flexShrink: 0 }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "120px", height: 18, flexShrink: 0 }}
                  />
                </div>
                <div className="flex gap-4 items-start w-full relative">
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{ width: 72, height: 72, borderRadius: 1, flexShrink: 0 }}
                  />
                  <div className="space-y-2 flex-1 min-w-0 pr-8">
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "90%", height: 20 }} />
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "60%", height: 16 }} />
                  </div>
                  <DsSkeleton
                    variant="circular"
                    animation="wave"
                    sx={{
                      width: 20,
                      height: 20,
                      position: "absolute",
                      right: 0,
                      top: "50%",
                      transform: "translateY(-50%)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="hidden lg:block">
        <Breadcrumb items={breadcrumbItems} />
      </div>
      <div className="lg:hidden flex items-center p-4 bg-[#F8F9FA] border-b border-gray-100">
        <Link href="/" className="flex items-center gap-2">
          <div className="size-8 bg-white rounded-full flex justify-center items-center font-bold shadow-sm">
            <ChevronLeft className="size-5 text-gray-900 ml-[-2px]" />
          </div>
          <span className="font-bold text-gray-900 ml-1 text-base tracking-wide">
            {t("order-history", "breadcrumb.orderHistory")}
          </span>
        </Link>
      </div>

      <div className="page-main-container w-container-responsive px-5 lg:px-0">
        <div className="hidden lg:grid lg:grid-cols-[1fr_auto_350px] gap-8 items-center mb-5 mt-1">
          <h1 className="text-xl font-bold text-gray-900 whitespace-nowrap">
            {t("order-history", "breadcrumb.orderHistory")}
          </h1>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleDownload}
              disabled={filteredOrders.length === 0}
              className="relative z-10 text-[#E91E63] font-bold text-sm flex items-center gap-1.5 uppercase tracking-wide cursor-pointer touch-manipulation min-h-9 px-1 disabled:opacity-50"
            >
              <Download className="size-[18px]" strokeWidth={2.5} />
              {t("order-history", "actions.download")}
            </button>
            <DropdownMenu
              value={activeTab === undefined ? "all" : activeTab}
              menuItems={tabOptions.map((opt) => ({
                label: opt.label,
                value: opt.value ?? "all",
              }))}
              onChange={(v) => {
                setActiveTab(v === "all" ? undefined : (v as OrderStatusGroup));
              }}
              modal={false}
              showCheckbox={false}
              classNames={{
                trigger: "w-auto min-w-[120px] !px-3 !py-2 font-medium",
                menuItem: "!p-3",
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setIsFaqModalOpen(true)}
            className="text-[26px] font-semibold text-gray-900 text-left"
          >
            {t("order-history", "contact.title")}
          </button>
        </div>

        <div className="lg:hidden flex flex-row flex-wrap justify-between items-center mb-6 gap-x-3 gap-y-2 mt-4">
          <h1 className="text-lg sm:text-[22px] font-bold text-gray-900 min-w-0 flex-1 truncate">
            {t("order-history", "breadcrumb.orderHistory")}
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            {showDownloadOnMobile && (
              <button
                type="button"
                onClick={handleDownload}
                disabled={filteredOrders.length === 0}
                className="relative z-10 text-[#E91E63] text-xs sm:text-sm flex items-center gap-1.5 uppercase tracking-wide whitespace-nowrap cursor-pointer touch-manipulation min-h-9 px-1 disabled:opacity-50"
              >
                <Download className="size-[18px]" strokeWidth={2.5} />
                <span className="hidden sm:inline">{t("order-history", "actions.download")}</span>
              </button>
            )}
            <DropdownMenu
              value={activeTab === undefined ? "all" : activeTab}
              menuItems={tabOptions.map((opt) => ({
                label: opt.label,
                value: opt.value ?? "all",
              }))}
              onChange={(v) => {
                setActiveTab(v === "all" ? undefined : (v as OrderStatusGroup));
              }}
              modal={false}
              showCheckbox={false}
              classNames={{
                trigger: "w-auto min-w-[88px] max-w-[44vw] !px-3 !py-2 font-medium",
                menuItem: "!p-3",
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-8 items-start">
          <div className="w-full min-w-0">
            {activeTab !== undefined &&
            filteredOrders.length < MIN_FILTERED_COUNT &&
            hasNextPage &&
            !isError ? (
              <div className="w-full">
                <div className="flex flex-col items-center justify-center min-h-[40vh] py-12">
                  <Loader2 className="size-8 animate-spin text-neutral-500 mb-4" />
                  <p className="text-neutral-600">{t("order-history", "loadingMore")}</p>
                </div>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center py-12">
                <div className="relative mb-6 md:mb-8 flex items-center justify-center">
                  <Image
                    src={properPath("/assets/empty-order-history-illustration.png")}
                    alt={t("order-history", "empty.imageAlt")}
                    width={300}
                    height={300}
                    className="w-48 h-48 md:w-64 md:h-64 object-contain"
                  />
                </div>

                <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 mb-3">
                  {activeTab === undefined
                    ? t("order-history", "empty.title")
                    : t("order-history", "empty.filteredTitle", {
                        tab:
                          tabOptions
                            .find((t) => t.value === activeTab)
                            ?.label?.toString()
                            .toLowerCase() || "such",
                      })}
                </h1>

                {activeTab === undefined && (
                  <p className="text-gray-600 mb-8 max-w-md text-base md:text-lg">
                    {t("order-history", "empty.description")}
                  </p>
                )}

                <Button
                  className="bg-[#A11450] hover:bg-[#8a1647] text-white px-8 py-6 text-base md:text-lg"
                  onClick={() => router.push("/store")}
                >
                  {t("order-history", "empty.button")}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-0 border-t border-gray-200">
                {filteredOrders.map((order) => {
                  const product = productIdToProduct[order.productId];
                  const isCancelled =
                    order.orderStatusGroup === OrderStatusGroup.CANCELLED || !!order.cancelledDate;
                  const showRefundMessage = isCancelled && isWithinSevenDays(order.cancelledDate);
                  const productImgSrc = getProductImage(order.productName, product?.image, t);
                  const isProductUnavailable = isCmsProductUnavailable(product, {
                    isOverride: !!getOrderOverride(order.productName, t),
                    productsReady: isProductsFetched && !isFetchingProducts,
                  });

                  return (
                    <Link
                      key={order.productOrderReference}
                      href={`/order-history/${order.productOrderReference}`}
                      className="group flex flex-col sm:flex-row sm:items-center justify-between px-0 py-5 border-b border-gray-200 hover:bg-gray-50/40 transition-colors gap-4 sm:gap-6 relative"
                    >
                      <div className="flex flex-col gap-4 w-full">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(order)}
                          <h3 className="font-semibold text-gray-900 text-base">
                            {getStatusText(order)}
                          </h3>
                        </div>

                        <div className="flex gap-4 items-start w-full relative">
                          <div className="relative size-[60px] md:size-[72px] bg-[#F7F8FA] border border-gray-100 flex-shrink-0 overflow-hidden">
                            {!product && isFetchingProducts ? (
                              <DsSkeleton
                                variant="rectangular"
                                animation="wave"
                                sx={{ width: "100%", height: "100%" }}
                              />
                            ) : (
                              <>
                                {productImgSrc ? (
                                  <Image
                                    src={productImgSrc}
                                    alt={t("order-history", "productImageAlt")}
                                    fill
                                    className="object-contain mix-blend-multiply p-1"
                                  />
                                ) : null}
                                {isProductUnavailable && <ProductUnavailableOverlay compact />}
                              </>
                            )}
                          </div>

                          <div className="space-y-1 font-medium text-sm text-gray-600 flex-1 min-w-0 pr-8">
                            <p className="text-gray-900 text-base line-clamp-2 md:line-clamp-1">
                              {getProductDisplayName(product?.name || order.productName, t)}
                            </p>
                            <p className="text-gray-500">
                              {t("order-history", "qtyAndDate", {
                                qty: order.quantity,
                                date: formatOrderDateShort(order.orderDate),
                              })}
                            </p>
                          </div>

                          <ChevronRight
                            strokeWidth={2}
                            className="size-5 text-gray-800 absolute right-0 top-1/2 -translate-y-1/2"
                          />
                        </div>

                        {showRefundMessage && (
                          <div className="bg-[#F8F7F3] px-3 py-2.5 flex items-start gap-2 max-w-[450px]">
                            <Info className="size-[18px] text-gray-800 shrink-0 mt-0.5" />
                            <p className="text-[13px] font-medium text-gray-800 leading-tight">
                              {t("order-history", "orderStatusInfo.refundInitiated")}
                            </p>
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}

                {/* Sentinel for infinite scroll */}
                {hasNextPage && (
                  <div ref={sentinelRef} className="min-h-[100px] py-4" aria-hidden="true" />
                )}

                {isFetchingNextPage && allOrders.length > 0 && (
                  <div className="flex justify-center py-6">
                    <Loader2 className="size-6 animate-spin text-neutral-500" />
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="hidden lg:block min-h-[200px] sticky top-6">
            {isContactLoading && (
              <div className="p-6">
                <ProseContentSkeleton />
              </div>
            )}

            {isContactError && (
              <div className="rounded-lg border border-red-500/50 bg-red-50 p-3 text-red-600 text-sm m-6">
                {contactError?.message ??
                  t("order-history", "contactError") ??
                  t("common", "labels.error")}
              </div>
            )}

            {!isContactLoading && !isContactError && contactInfo.items.length > 0 && (
              <div className="p-0">
                <div className="w-[346px] min-h-[148px] border border-[#E5E5E5] rounded-[4px] p-3 flex flex-col gap-3">
                  {contactInfo.items.map((item) => (
                    <div key={item.type}>
                      <div className="flex items-center gap-2 text-gray-900 font-bold text-base leading-6 tracking-[0.24px]">
                        {item.type === "email" ? (
                          <Mail className="size-[17px] text-gray-700" />
                        ) : (
                          <RiCustomerService2Line className="size-[17px] text-gray-700" />
                        )}
                        <span>
                          {item.type === "email"
                            ? t("order-history", "contact.email")
                            : t("order-history", "contact.mobile")}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-5 text-gray-600">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!isContactLoading && !isContactError && !contactData?.html && (
              <p className="text-gray-500 p-6">
                {t("order-history", "noContactDetails") ?? t("contact-us", "noContent")}
              </p>
            )}
          </aside>
        </div>
      </div>

      <DialogRoot open={isFaqModalOpen} onOpenChange={setIsFaqModalOpen}>
        <DialogContent className="bg-white w-[95vw] max-w-[900px] max-h-[85vh] overflow-hidden p-0">
          <div className="px-6 pt-6 pb-4 border-b border-gray-200">
            <DialogTitle className="text-xl font-semibold text-gray-900">
              {t("footer", "links.faqs") ?? "FAQs"}
            </DialogTitle>
          </div>
          <div className="overflow-y-auto max-h-[calc(85vh-72px)] px-2 md:px-4">
            <VoucherFAQ slug="Footer-FAQs" showCategories />
          </div>
        </DialogContent>
      </DialogRoot>

      <ScrollToTopButton />
    </div>
  );
};

export default OrderHistoryPage;
