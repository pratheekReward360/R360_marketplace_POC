"use client";

import { useEffect, useRef, useState } from "react";
import Image from "@/components/ImageWithFallback";
import { useRouter, useSearchParams } from "next/navigation";
import { useGetAllProducts, useGetProductCategories } from "@/apis/cms/cmsApis";
import { formatPoints } from "@/lib/utils";
import { DsSkeleton } from "@am92/react-design-system";
import {
  Product,
  ProductCategory,
  ProductType,
  SortBy,
} from "@/common/cmsEntities/productEntities";
import { DropdownItems } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import Link from "next/link";
import VoucherSortDrawer from "@/app/vouchers/VoucherSortDrawer";
import VoucherFiltersDrawer from "@/app/vouchers/VoucherFiltersDrawer";
import { useVoucherFilters } from "@/app/vouchers/useVoucherFilters";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { getCurrencyIconPath } from "@/lib/currencyIcons";
import {
  trackCategoryFiltersChanged,
  trackCategoryViewed,
  trackVoucherClicked,
} from "@/lib/analytics/events";

const VoucherProductSkeleton = () => (
  <div className="flex flex-col rounded-lg md:rounded-xl border border-gray-100 md:border-gray-200 bg-white shadow-sm overflow-hidden">
    <div className="relative aspect-square w-full overflow-hidden bg-[#F5F5F5]">
      <DsSkeleton
        variant="rectangular"
        animation="wave"
        sx={{ width: "100%", height: "100%", borderRadius: 0 }}
      />
    </div>
    <div className="space-y-2 md:space-y-3 p-3">
      <DsSkeleton variant="text" animation="wave" sx={{ width: "80%", height: 16 }} />
      <DsSkeleton variant="text" animation="wave" sx={{ width: "55%", height: 14 }} />
      <DsSkeleton variant="text" animation="wave" sx={{ width: "45%", height: 20 }} />
    </div>
  </div>
);

const VoucherProductCard = ({
  product,
  brandProductCount = 1,
}: {
  product: Product;
  brandProductCount?: number;
}) => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  // Check if product has multiple price options (variants or multiple products in brand)
  const variantSize = product.variant_size;
  const hasVariants = variantSize && Array.isArray(variantSize) && variantSize.length > 0;
  const hasMultipleOptions =
    (hasVariants && variantSize && variantSize.length > 1) || brandProductCount > 1;

  let priceDisplay: string | undefined;
  if (hasVariants && variantSize) {
    const prices = variantSize
      .map((variant) => {
        const price = variant.price;
        return typeof price === "string"
          ? parseFloat(price)
          : typeof price === "number"
            ? price
            : null;
      })
      .filter((p): p is number => p !== null && !isNaN(p));

    if (prices.length > 0) {
      const minPrice = Math.min(...prices);
      priceDisplay = hasMultipleOptions
        ? `Rs.${minPrice.toLocaleString("en-IN")} onwards`
        : `Rs.${minPrice.toLocaleString("en-IN")}`;
    }
  } else {
    const mrp = product.lmsProductInfo?.mrp ?? product.price;
    priceDisplay =
      mrp && typeof mrp === "number"
        ? hasMultipleOptions
          ? `Rs.${mrp.toLocaleString("en-IN")} Onwards`
          : `Rs.${mrp.toLocaleString("en-IN")}`
        : undefined;
  }

  const lmsProductInfo = product.lmsProductInfo?.productCurrencies?.[activeCurrency];
  const numericValue = lmsProductInfo?.productCurrencyValue;

  const formattedNum = typeof numericValue === "number" ? formatPoints(numericValue) : undefined;
  const displayValue =
    formattedNum !== undefined
      ? hasMultipleOptions
        ? `${t("voucher-redemption", "voucherCategoryTabs.from")} ${formattedNum}`
        : `${formattedNum}`
      : undefined;

  const iconSrc = getCurrencyIconPath(activeCurrency);
  const iconAlt =
    activeCurrency === CurrencyType.Points
      ? t("common", "labels.points")
      : t("common", "labels.miles");

  return (
    <Link
      href={`/vouchers/${product.uuid}/${product.slug}`}
      className="flex flex-col gap-2 md:gap-3 group block"
      onClick={() => {
        trackVoucherClicked({ source: "vouchers_grid", product });
      }}
    >
      <div className="flex flex-col rounded-lg bg-white border border-gray-200 shadow-sm overflow-hidden">
        <div className="relative aspect-square w-full overflow-hidden bg-white flex items-center justify-center">
          {product.image ? (
            <div className="relative w-full h-[80%] -mt-[20%] overflow-hidden">
              <Image
                src={product.image}
                alt={product.name}
                fill
                className="object-contain p-3 md:p-4 transform transition-transform duration-600 ease-out will-change-transform group-hover:scale-[1.1]"
                sizes="(max-width: 768px) 50vw, (max-width: 1024px) 25vw, 20vw"
              />
            </div>
          ) : (
            <div className="w-full bg-white" style={{ height: "80%" }} />
          )}

          {/* Price Badge - Centered with background only around text */}
          {priceDisplay && (
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
              <div className="bg-gray-100 px-2 py-1 md:px-3 md:py-1.5 rounded-sm inline-block">
                <span
                  className="text-xs md:text-sm font-semibold text-[#97144D] whitespace-nowrap"
                  style={{ fontFamily: "var(--font-lato)" }}
                >
                  {priceDisplay}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 md:gap-2">
        <h3
          className="text-sm md:text-base font-semibold text-gray-900 line-clamp-2"
          title={product.brand}
          style={{ fontFamily: "var(--font-lato)" }}
        >
          {product.brand}
        </h3>

        <div
          className="text-xs md:text-sm text-gray-600 font-normal"
          style={{ fontFamily: "var(--font-lato)" }}
        >
          {product.redeemType === "online"
            ? t("voucher-redemption", "voucherCategoryTabs.online")
            : product.redeemType === "offline"
              ? t("voucher-redemption", "voucherCategoryTabs.inStore")
              : t("voucher-redemption", "voucherCategoryTabs.inStoreOnline")}
        </div>

        {displayValue && (
          <div className="flex items-center gap-1.5 md:gap-2">
            {iconSrc && <img src={iconSrc} alt={iconAlt} className="w-4 h-4 md:w-5 md:h-5" />}
            <span
              className="text-xs md:text-sm font-semibold text-gray-900"
              style={{ fontFamily: "var(--font-lato)" }}
            >
              {displayValue}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
};

const VoucherProductsEmptyState = () => {
  const { t } = useContent();
  return (
    <div className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-muted-foreground">
      <span>{t("voucher-redemption", "voucherCategoryTabs.noVouchers")}</span>
      <span>{t("voucher-redemption", "voucherCategoryTabs.checkBackSoon")}</span>
    </div>
  );
};

const getVoucherProductValue = (p: Product, activeCurrency: CurrencyType): number => {
  const lmsProductCurrency = p.lmsProductInfo?.productCurrencies?.[activeCurrency];
  const v = lmsProductCurrency?.productCurrencyValue;
  return typeof v === "number" && !isNaN(v) ? v : Infinity;
};

const sortVoucherBrandProducts = (
  items: { product: Product; brandProductCount: number }[],
  sortBy: string | SortBy | undefined,
  activeCurrency: CurrencyType
) => {
  const sort = sortBy || SortBy.relevance;

  return [...items].sort((a, b) => {
    const aInStock = a.product.lmsProductInfo?.isInStock ? 1 : 0;
    const bInStock = b.product.lmsProductInfo?.isInStock ? 1 : 0;
    if (aInStock !== bInStock) return bInStock - aInStock;

    if (sort === SortBy.priceLowToHigh) {
      return (
        getVoucherProductValue(a.product, activeCurrency) -
        getVoucherProductValue(b.product, activeCurrency)
      );
    }

    if (sort === SortBy.newestFirst) {
      const aNew = a.product.isNew ? 1 : 0;
      const bNew = b.product.isNew ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      const aUpdated = a.product.updatedAt ? new Date(a.product.updatedAt).getTime() : 0;
      const bUpdated = b.product.updatedAt ? new Date(b.product.updatedAt).getTime() : 0;
      if (bUpdated !== aUpdated) return bUpdated - aUpdated;
      const aCreated = a.product.createdAt ? new Date(a.product.createdAt).getTime() : 0;
      const bCreated = b.product.createdAt ? new Date(b.product.createdAt).getTime() : 0;
      return bCreated - aCreated;
    }

    const aSeq = a.product.sequence ?? Infinity;
    const bSeq = b.product.sequence ?? Infinity;
    return aSeq - bSeq;
  });
};

const VoucherCategoriesSkeleton = () => (
  <div className="flex flex-col gap-1 md:gap-6">
    {/* Category Tabs Skeleton */}
    <div className="w-full border-b border-gray-200 pb-0 md:pb-2">
      <div className="flex gap-4 overflow-x-auto md:overflow-visible pb-2 md:pb-0 hide-scrollbar">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex flex-col items-center flex-shrink-0 w-24 md:flex-1">
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "100%",
                height: { xs: "80px", md: "96px" },
                borderRadius: "8px",
              }}
            />
            <div className="relative w-full flex flex-col items-center pt-3 pb-4 gap-2">
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: "80%",
                  height: { xs: "12px", md: "14px" },
                }}
              />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "100%",
                  height: "6px",
                  borderRadius: "4px",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Title and Filters Skeleton */}
    <div className="pt-0 md:pt-10 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <DsSkeleton
          variant="text"
          animation="wave"
          sx={{
            width: { xs: "200px", md: "300px" },
            height: { xs: "24px", md: "32px" },
            display: { xs: "none", md: "block" },
          }}
        />

        {/* Filter Dropdowns Skeleton - Hidden on mobile */}
        <div className="hidden md:flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: "80px",
                height: "16px",
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "150px",
                height: "40px",
                borderRadius: "6px",
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: "100px",
                height: "16px",
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "208px",
                height: "44px",
                borderRadius: "4px",
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: "70px",
                height: "16px",
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "150px",
                height: "40px",
                borderRadius: "6px",
              }}
            />
          </div>
        </div>
      </div>
    </div>

    {/* Products Grid Skeleton */}
    <div className="mt-6 grid grid-cols-2 gap-3 md:gap-8 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {Array.from({ length: 8 }).map((_, index) => (
        <VoucherProductSkeleton key={index} />
      ))}
    </div>
  </div>
);

export const VoucherCategoryTabs = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categorySlug = searchParams.get("category") || undefined;
  const didViewRef = useRef(false);
  const lastFiltersRef = useRef<string>("");
  const { activeCurrency } = useActiveCurrency();
  const { t } = useContent();

  // Filter states (persisted in Zustand store across navigations)
  const {
    redeemAt,
    sortBy,
    pointsRange,
    selectedPointsRange,
    setRedeemAt,
    setSortBy,
    setPointsRange,
    setSelectedPointsRange,
    clearFilters,
  } = useVoucherFilters();

  // UI-only state (no need to persist)
  const [pointsRangeOpen, setPointsRangeOpen] = useState(false);
  const [redeemAtOpen, setRedeemAtOpen] = useState(false);
  const [sortByOpen, setSortByOpen] = useState(false);

  const {
    data: categories,
    isLoading: categoriesLoading,
    error: categoriesError,
  } = useGetProductCategories({ productType: ProductType.digital_voucher });

  // Move all derived values and effects to the top, before any conditional returns
  const defaultCategorySlug = categories?.[0]?.slug;
  const activeCategory = categories?.find((it) => it.slug === categorySlug) || categories?.[0];

  const handleTabChange = (slug: string) => {
    if (typeof window !== "undefined") {
      // Reset filters only when explicitly switching to a different category
      // (not on initial load or when returning from a product detail page)
      if (categorySlug && slug !== categorySlug) {
        clearFilters();
      }
      const params = new URLSearchParams(window.location.search);
      params.set("category", slug);
      router.replace(`?${params.toString()}`, { scroll: false });
    }
  };

  // Filter options
  const redeemAtOptions = [
    { label: t("voucher-redemption", "voucherCategoryTabs.both"), value: "both" },
    { label: t("voucher-redemption", "voucherCategoryTabs.inStore"), value: "in-store" },
    { label: t("voucher-redemption", "voucherCategoryTabs.online"), value: "online" },
  ];

  const MAX_RANGE = 100000;

  // Separate ranges for Miles and Points
  const milesRangeOptions = [
    { value: "under-5000", min: 0, max: 4999, isUnder: true as const },
    { value: "5000-10000", min: 5000, max: 10000 },
    { value: "10000-50000", min: 10000, max: 50000 },
    { value: "50000-100000", min: 50000, max: 100000 },
    { value: "above-100000", min: 100000, max: MAX_RANGE, isAbove: true as const },
  ];

  const pointsRangeOptions = [
    { value: "under-5000", min: 0, max: 4999, isUnder: true as const },
    { value: "5000-10000", min: 5000, max: 10000 },
    { value: "10000-50000", min: 10000, max: 50000 },
    { value: "50000-100000", min: 50000, max: 100000 },
    { value: "above-100000", min: 100000, max: MAX_RANGE, isAbove: true as const },
  ];

  const sortByOptions: DropdownItems[] = [
    { label: t("category", "sortOptions.relevance"), value: SortBy.relevance },
    { label: t("category", "sortOptions.newestFirst"), value: SortBy.newestFirst },
    { label: t("category", "sortOptions.priceLowToHigh"), value: SortBy.priceLowToHigh },
  ];

  // Derived label for buttons
  const redeemAtLabel =
    redeemAtOptions.find((opt) => opt.value === redeemAt)?.label ||
    t("voucher-redemption", "voucherCategoryTabs.redeemAtLabel");

  const isPointsCurrency = activeCurrency === CurrencyType.Points;
  const unitLabel = isPointsCurrency
    ? t("voucher-redemption", "voucherCategoryTabs.unitPoints")
    : t("voucher-redemption", "voucherCategoryTabs.unitMiles");

  const currentRangeOptions = isPointsCurrency ? pointsRangeOptions : milesRangeOptions;
  const iconSrc = getCurrencyIconPath(activeCurrency);
  const iconAlt = isPointsCurrency ? t("common", "labels.points") : t("common", "labels.miles");

  const pointsRangeLabel = (() => {
    const opt = currentRangeOptions.find((o) => o.value === selectedPointsRange);
    if (!opt) return <>{unitLabel} Range</>;
    if ("isUnder" in opt && opt.isUnder) {
      return (
        <span className="flex items-center gap-1">
          Under <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
          {(opt.max + 1).toLocaleString("en-IN")}
        </span>
      );
    }
    if ("isAbove" in opt && opt.isAbove) {
      return (
        <span className="flex items-center gap-1">
          Above <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
          {opt.min.toLocaleString("en-IN")}
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1">
        <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
        {opt.min.toLocaleString("en-IN")} -{" "}
        <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
        {opt.max.toLocaleString("en-IN")}
      </span>
    );
  })();
  const sortByLabel =
    sortByOptions.find((opt) => opt.value === sortBy)?.label ||
    t("voucher-redemption", "voucherSort.sortByPrefix");

  // All hooks must be called before any conditional returns
  useEffect(() => {
    if (!categorySlug && defaultCategorySlug) {
      handleTabChange(defaultCategorySlug);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categorySlug, defaultCategorySlug]);

  useEffect(() => {
    didViewRef.current = false;
    lastFiltersRef.current = "";
  }, [activeCategory?.slug]);

  useEffect(() => {
    if (!activeCategory?.slug) return;
    if (!didViewRef.current) {
      didViewRef.current = true;
      trackCategoryViewed({
        category_slug: activeCategory.slug,
        product_type: ProductType.digital_voucher,
        filters: { redeemAt, sortBy, pointsRange, selectedPointsRange },
      });
    }
  }, [activeCategory?.slug, pointsRange, redeemAt, selectedPointsRange, sortBy]);

  useEffect(() => {
    if (!activeCategory?.slug) return;
    const snapshot = JSON.stringify({ redeemAt, sortBy, pointsRange, selectedPointsRange });
    if (lastFiltersRef.current === snapshot) return;
    if (lastFiltersRef.current) {
      trackCategoryFiltersChanged({
        category_slug: activeCategory.slug,
        filters: JSON.parse(snapshot) as Record<string, unknown>,
      });
    }
    lastFiltersRef.current = snapshot;
  }, [activeCategory?.slug, pointsRange, redeemAt, selectedPointsRange, sortBy]);

  // Initialize base range from selected radio option
  useEffect(() => {
    const opt = currentRangeOptions.find((o) => o.value === selectedPointsRange);
    if (opt) {
      setPointsRange([opt.min, opt.max]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset all voucher filters when currency actually changes (not on mount/remount)
  const prevCurrencyRef = useRef(activeCurrency);
  useEffect(() => {
    if (prevCurrencyRef.current === activeCurrency) {
      // Same currency — either initial mount or remount, skip clearing
      return;
    }
    // Currency actually changed
    prevCurrencyRef.current = activeCurrency;
    clearFilters();

    // Close any open popovers
    setPointsRangeOpen(false);
    setRedeemAtOpen(false);
    setSortByOpen(false);

    // Reset analytics tracking refs so a fresh view/filters snapshot is sent
    didViewRef.current = false;
    lastFiltersRef.current = "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCurrency]);

  // Close all popovers when the user scrolls the page (ignore scroll attempts
  // originating inside a PopoverContent so internal scrolling still works)
  useEffect(() => {
    const anyOpen = redeemAtOpen || pointsRangeOpen || sortByOpen;
    if (!anyOpen) return;

    const closeAll = () => {
      if (redeemAtOpen) setRedeemAtOpen(false);
      if (pointsRangeOpen) setPointsRangeOpen(false);
      if (sortByOpen) setSortByOpen(false);
    };

    const handleScrollAttempt = (event: Event) => {
      const target = event.target as Node | null;
      if (target instanceof Element && target.closest('[data-slot="popover-content"]')) {
        return;
      }
      closeAll();
    };

    window.addEventListener("scroll", closeAll, { passive: true });
    window.addEventListener("wheel", handleScrollAttempt, { passive: true });
    window.addEventListener("touchmove", handleScrollAttempt, { passive: true });
    return () => {
      window.removeEventListener("scroll", closeAll);
      window.removeEventListener("wheel", handleScrollAttempt);
      window.removeEventListener("touchmove", handleScrollAttempt);
    };
  }, [redeemAtOpen, pointsRangeOpen, sortByOpen]);

  if (categoriesLoading) {
    return <VoucherCategoriesSkeleton />;
  }

  if (categoriesError || !categories?.length) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-muted-foreground">
        {t("voucher-redemption", "voucherCategoryTabs.loadCategoriesError") ||
          "Unable to load voucher categories at the moment. Please try again later."}
      </div>
    );
  }

  const handleApplyFilters = () => {
    // Apply filters logic can be added here
  };

  const handleClearFilters = () => {
    clearFilters();
  };

  const handleRedeemAtChange = (value?: string) => {
    setRedeemAt(value);
    setRedeemAtOpen(false);
  };

  const handleSortByChange = (value?: string | SortBy) => {
    setSortBy(value);
    setSortByOpen(false);
  };

  const handlePointsRangeSelect = (value?: string) => {
    setSelectedPointsRange(value);
    if (!value) {
      setPointsRange(undefined);
    } else {
      const opt = currentRangeOptions.find((o) => o.value === value);
      if (opt) {
        setPointsRange([opt.min, opt.max]);
      }
    }
    setPointsRangeOpen(false);
  };

  return (
    <div className="flex flex-col gap-1 md:gap-6 px-5 md:px-0">
      {/* Categories Row - Horizontal scroll on mobile, grid on desktop */}
      <div className="w-full border-b border-gray-200 pb-0 md:pb-2">
        <div className="flex gap-4 overflow-x-auto md:overflow-visible pb-2 md:pb-0 hide-scrollbar">
          {categories.map((category) => {
            const isActive = categorySlug === category.slug;
            // Limit label to 3 words
            const limitedLabel = category.name.split(" ").slice(0, 3).join(" ");
            return (
              <div
                key={category.slug}
                className="flex flex-col items-center flex-shrink-0 w-24 md:flex-1"
              >
                <button
                  onClick={() => handleTabChange(category.slug)}
                  className={`group flex items-center justify-center w-full h-20 md:h-24 transition-all duration-300 hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 rounded-lg ${
                    isActive ? "bg-[#F4EBF9]" : "bg-[#F3F3F3]"
                  }`}
                >
                  {/* Category Image - Fixed container */}
                  <div className="relative w-full h-full">
                    {category.imageUrl ? (
                      <div className="absolute left-1/2 w-full h-full -translate-x-1/2">
                        <Image
                          src={category.imageUrl}
                          alt={category.name}
                          fill
                          quality={100}
                          className="object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                          sizes="(max-width: 768px) 48px, 64px"
                        />
                      </div>
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-gray-100 text-xs md:text-base font-semibold text-gray-600 rounded">
                        {limitedLabel}
                      </span>
                    )}
                  </div>
                </button>
                {/* Label + Indicator container - outside the card */}
                <div className="relative w-full flex flex-col items-center pt-3 pb-4 gap-2">
                  <span className="block w-full text-center text-xs md:text-sm font-medium leading-tight line-clamp-2">
                    {limitedLabel}
                  </span>
                  <div
                    className={`absolute -bottom-[6px] left-0 right-0 h-[6px] rounded-full transition-all duration-300 bg-[#A11450] ${
                      isActive ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {activeCategory ? (
        <div className="pt-0 md:pt-10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h2 className="hidden md:block text-xl md:text-2xl font-semibold">
              {activeCategory.name}
            </h2>

            {/* Filter Dropdowns - Hidden on mobile */}
            <div className="hidden md:flex flex-wrap items-end gap-3">
              {/* Redeem At Dropdown */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold" style={{ color: "#282828" }}>
                  Redeem at
                </label>
                <Popover open={redeemAtOpen} onOpenChange={setRedeemAtOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-[200px] min-h-[44px] justify-between font-semibold bg-white border border-gray-300 rounded-md px-4 py-3 text-sm"
                      type="button"
                      style={{ color: "#282828" }}
                    >
                      <span className="truncate">{redeemAtLabel}</span>
                      {redeemAtOpen ? (
                        <ChevronUp size={16} className="text-gray-500 shrink-0" />
                      ) : (
                        <ChevronDown size={16} className="text-gray-500 shrink-0" />
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-[200px] min-w-[200px] bg-white border border-gray-200 shadow-lg rounded-xl p-0"
                  >
                    <RadioGroup
                      value={redeemAt}
                      onValueChange={handleRedeemAtChange}
                      className="gap-0"
                    >
                      {redeemAtOptions.map((option) => {
                        const id = `redeem-at-${option.value}`;
                        return (
                          <label
                            key={option.value}
                            htmlFor={id}
                            className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-primary/5"
                            onClick={(e) => {
                              if (redeemAt === option.value) {
                                e.preventDefault();
                                setRedeemAt(undefined);
                                setRedeemAtOpen(false);
                              }
                            }}
                          >
                            <RadioGroupItem value={option.value} id={id} />
                            <span className="text-sm font-medium text-gray-900">
                              {option.label}
                            </span>
                          </label>
                        );
                      })}
                    </RadioGroup>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Points Range Dropdown */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold" style={{ color: "#282828" }}>
                  {unitLabel} Range
                </label>
                <Popover open={pointsRangeOpen} onOpenChange={setPointsRangeOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="box-border h-[44px] min-h-0 w-[208px] shrink-0 justify-between !gap-1 !rounded-[4px] border border-gray-300 !p-2 bg-white text-sm font-semibold opacity-100"
                      type="button"
                      style={{ color: "#282828" }}
                    >
                      <span className="min-w-0 flex-1 truncate text-left">{pointsRangeLabel}</span>
                      {pointsRangeOpen ? (
                        <ChevronUp size={16} className="text-gray-500 shrink-0" />
                      ) : (
                        <ChevronDown size={16} className="text-gray-500 shrink-0" />
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-[208px] min-w-[208px] max-w-[208px] rounded-lg border border-gray-200 bg-white p-0 pt-2 pb-2 shadow-md outline-hidden"
                  >
                    <RadioGroup
                      value={selectedPointsRange}
                      onValueChange={handlePointsRangeSelect}
                      className="grid gap-0"
                    >
                      {currentRangeOptions.map((option) => {
                        const id = `points-range-${option.value}`;
                        return (
                          <label
                            key={option.value}
                            htmlFor={id}
                            className="flex cursor-pointer items-center gap-2 px-3 py-2.5 hover:bg-primary/5"
                            style={{ color: "#282828" }}
                            onClick={(e) => {
                              if (selectedPointsRange === option.value) {
                                e.preventDefault();
                                handlePointsRangeSelect(undefined);
                              }
                            }}
                          >
                            <RadioGroupItem value={option.value} id={id} className="shrink-0" />
                            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-sm font-medium tabular-nums leading-snug">
                              {"isUnder" in option && option.isUnder ? (
                                <>
                                  Under{" "}
                                  <img
                                    src={iconSrc}
                                    alt={iconAlt}
                                    className="size-4 shrink-0 inline-block align-middle"
                                  />
                                  {(option.max + 1).toLocaleString("en-IN")}
                                </>
                              ) : "isAbove" in option && option.isAbove ? (
                                <>
                                  Above{" "}
                                  <img
                                    src={iconSrc}
                                    alt={iconAlt}
                                    className="size-4 shrink-0 inline-block align-middle"
                                  />
                                  {option.min.toLocaleString("en-IN")}
                                </>
                              ) : (
                                <>
                                  <img
                                    src={iconSrc}
                                    alt={iconAlt}
                                    className="size-4 shrink-0 inline-block align-middle"
                                  />
                                  {option.min.toLocaleString("en-IN")}
                                  {" - "}
                                  <img
                                    src={iconSrc}
                                    alt={iconAlt}
                                    className="size-4 shrink-0 inline-block align-middle"
                                  />
                                  {option.max.toLocaleString("en-IN")}
                                </>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </RadioGroup>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Sort By Dropdown */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold" style={{ color: "#282828" }}>
                  Sort by
                </label>
                <Popover open={sortByOpen} onOpenChange={setSortByOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-[200px] min-h-[44px] justify-between font-semibold bg-white border border-gray-300 rounded-md px-4 py-3 text-sm"
                      type="button"
                      style={{ color: "#282828" }}
                    >
                      <span className="truncate">{sortByLabel}</span>
                      {sortByOpen ? (
                        <ChevronUp size={16} className="text-gray-500 shrink-0" />
                      ) : (
                        <ChevronDown size={16} className="text-gray-500 shrink-0" />
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-[200px] min-w-[200px] bg-white border border-gray-200 shadow-lg rounded-xl p-0"
                  >
                    <RadioGroup value={sortBy} onValueChange={handleSortByChange} className="gap-0">
                      {sortByOptions.map((option) => {
                        const id = `sort-by-${option.value}`;
                        return (
                          <label
                            key={option.value}
                            htmlFor={id}
                            className="flex items-center gap-3 px-4 py-4 cursor-pointer hover:bg-primary/5"
                            onClick={(e) => {
                              if (sortBy === option.value) {
                                e.preventDefault();
                                setSortBy(undefined);
                                setSortByOpen(false);
                              }
                            }}
                          >
                            <RadioGroupItem value={option.value} id={id} />
                            <span className="text-sm font-medium text-gray-900">
                              {option.label}
                            </span>
                          </label>
                        );
                      })}
                    </RadioGroup>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <VoucherCategoryTabContent
        category={activeCategory}
        filters={{
          redeemAt,
          sortBy,
          pointsRange,
        }}
      />

      {/* Mobile Filter and Sort Bottom Bar */}
      {categoriesLoading ? (
        <div className="md:hidden fixed flex items-center bottom-0 left-0 right-0 bg-white divide-x divide-gray-200 border-t border-gray-200 z-10">
          <div className="flex-1 flex items-center justify-center py-3">
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "80%",
                height: "40px",
                borderRadius: "6px",
              }}
            />
          </div>
          <div className="flex-1 flex items-center justify-center py-3">
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "80%",
                height: "40px",
                borderRadius: "6px",
              }}
            />
          </div>
        </div>
      ) : (
        <div className="md:hidden fixed flex items-center bottom-0 left-0 right-0 bg-white divide-x divide-gray-200 border-t border-gray-200 z-10">
          <VoucherSortDrawer
            sortOptions={sortByOptions.map(({ label, value }) => ({ label, value }))}
            value={sortBy}
            onChange={setSortBy}
          />

          <VoucherFiltersDrawer
            redeemAt={redeemAt}
            sortBy={sortBy}
            selectedPointsRange={selectedPointsRange}
            onRedeemAtChange={(value) => setRedeemAt(value)}
            onSortByChange={(value) => setSortBy(value || SortBy.relevance)}
            onPointsRangeSelect={handlePointsRangeSelect}
            onApplyFilters={handleApplyFilters}
            onClearFilters={handleClearFilters}
          />
        </div>
      )}
    </div>
  );
};

const VoucherCategoryTabContent = ({
  category,
  filters,
}: {
  category?: ProductCategory;
  filters?: {
    redeemAt?: string;
    sortBy?: string | SortBy;
    pointsRange?: [number, number];
  };
}) => {
  const { activeCurrency } = useActiveCurrency();
  const { t } = useContent();

  const { data, isLoading, error } = useGetAllProducts({
    page: 1,
    perPage: 500,
    productType: ProductType.digital_voucher,
    categorySlug: category?.slug,
  });

  if (isLoading) {
    return (
      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-8 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 8 }).map((_, index) => (
          <VoucherProductSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mt-6 rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-muted-foreground">
        {t("voucher-redemption", "voucherCategoryTabs.loadVouchersError") ||
          "Unable to load vouchers. Please try again later."}
      </div>
    );
  }

  if (!data.data.length) {
    return (
      <div className="mt-5">
        <VoucherProductsEmptyState />
      </div>
    );
  }

  const filteredProducts = (() => {
    // Start with products that have valid lmsProductInfo
    const productsWithPrice = data.data.filter(
      (product) =>
        product.lmsProductInfo &&
        typeof product.lmsProductInfo === "object" &&
        Object.keys(product.lmsProductInfo).length > 0
    );

    const productsPriceFiltered = filters?.pointsRange
      ? productsWithPrice.filter((product) => {
          const [minRange, maxRange] = filters.pointsRange!;
          const lmsProductCurrency = product.lmsProductInfo.productCurrencies[activeCurrency];
          const actualPoints = lmsProductCurrency.productCurrencyValue;

          const value = typeof actualPoints === "number" ? actualPoints : undefined;

          if (typeof value !== "number") return false;
          return value >= minRange && value <= maxRange;
        })
      : productsWithPrice;

    const redeemAt = filters?.redeemAt;
    const productsFilteredByRedeem = !redeemAt
      ? productsPriceFiltered
      : productsPriceFiltered.filter((p) => {
          const r = p.redeemType;
          // both → only dual redeemable; in-store → offline + both; online → online + both
          if (redeemAt === "both") return r === "both";
          if (redeemAt === "online") return r === "online" || r === "both";
          if (redeemAt === "in-store") return r === "offline" || r === "both";
          return true;
        });

    const getVariantGroupKey = (variantSize: any[] | undefined): string | null => {
      if (!variantSize || !Array.isArray(variantSize) || variantSize.length === 0) {
        return null;
      }
      const sorted = [...variantSize]
        .map((v) => ({
          productId: String(v.productId || ""),
          slug: String(v.slug || ""),
          price: String(v.price || ""),
        }))
        .sort((a, b) => a.productId.localeCompare(b.productId));
      return JSON.stringify(sorted);
    };

    // Group products by their variant_size array
    const variantGroups = new Map<string, Product[]>();
    const standaloneProducts: Product[] = [];
    const allVariantProductIds = new Set<string>(); // All productIds that appear in ANY variant_size array

    productsFilteredByRedeem.forEach((product) => {
      const groupKey = getVariantGroupKey(product.variant_size);
      if (groupKey) {
        if (!variantGroups.has(groupKey)) {
          variantGroups.set(groupKey, []);
        }
        variantGroups.get(groupKey)!.push(product);
        product.variant_size!.forEach((variant) => {
          if (variant.productId) {
            allVariantProductIds.add(variant.productId);
          }
        });
      } else {
        standaloneProducts.push(product);
      }
    });

    const keptVariantProducts: Product[] = [];
    const keptProductIds = new Set<string>();
    const productsToHide = new Set<string>();
    variantGroups.forEach((groupProducts) => {
      if (groupProducts.length === 0) return;
      let selectedProduct = groupProducts.find((p) => {
        return (
          p.variant_size &&
          Array.isArray(p.variant_size) &&
          p.variant_size.some((v) => v.default === true)
        );
      });
      if (!selectedProduct) {
        selectedProduct = groupProducts.reduce((min, current) => {
          const getMinPrice = (p: Product): number => {
            if (p.variant_size && Array.isArray(p.variant_size) && p.variant_size.length > 0) {
              const prices = p.variant_size
                .map((v) => {
                  const price = v.price;
                  return typeof price === "string"
                    ? parseFloat(price)
                    : typeof price === "number"
                      ? price
                      : null;
                })
                .filter((p): p is number => p !== null && !isNaN(p));
              return prices.length > 0 ? Math.min(...prices) : Infinity;
            }
            return p.lmsProductInfo?.mrp ?? p.price ?? Infinity;
          };
          const minPrice = getMinPrice(min);
          const currentPrice = getMinPrice(current);
          return currentPrice < minPrice ? current : min;
        });
      }

      if (selectedProduct) {
        keptVariantProducts.push(selectedProduct);
        keptProductIds.add(selectedProduct.productId);
        groupProducts.forEach((p) => {
          if (p.productId !== selectedProduct!.productId) {
            productsToHide.add(p.productId);
          }
        });
      }
    });

    const filteredStandalone = standaloneProducts.filter((product) => {
      return !allVariantProductIds.has(product.productId);
    });

    const allProducts = [...keptVariantProducts, ...filteredStandalone];
    return allProducts.filter((product) => {
      return !productsToHide.has(product.productId);
    });
  })();

  if (!filteredProducts.length) {
    return (
      <div className="mt-5">
        <VoucherProductsEmptyState />
      </div>
    );
  }

  // Deduplicate by brand: show one card per brand with the lowest price
  const productsByBrand = filteredProducts.reduce<Map<string, Product[]>>((acc, product) => {
    const brand = product.brand?.trim() || "Other";
    const list = acc.get(brand) ?? [];
    list.push(product);
    acc.set(brand, list);
    return acc;
  }, new Map());

  const onePerBrandWithCount = sortVoucherBrandProducts(
    Array.from(productsByBrand.entries()).map(([, products]) => {
      const product = products.reduce((lowest, curr) =>
        getVoucherProductValue(curr, activeCurrency) <
        getVoucherProductValue(lowest, activeCurrency)
          ? curr
          : lowest
      );
      return { product, brandProductCount: products.length };
    }),
    filters?.sortBy,
    activeCurrency
  );

  return (
    <div className="mt-5">
      <div className="grid grid-cols-2 gap-3 md:gap-8 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {onePerBrandWithCount.map(({ product, brandProductCount }) => {
          const key = product.uuid || product.productId || product.sku || product.slug;
          return (
            <VoucherProductCard key={key} product={product} brandProductCount={brandProductCount} />
          );
        })}
      </div>
    </div>
  );
};
