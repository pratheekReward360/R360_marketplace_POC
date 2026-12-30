"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { useGetWishList } from "@/apis/lms/wishlistApis";
import { DsSkeleton } from "@am92/react-design-system";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetAllProducts, useGetProductCategories } from "@/apis/cms/cmsApis";
import { useContent } from "@/Provider/ContentProvider";
import { trackSearchResultsViewed } from "@/lib/analytics/events";
import { formatPoints } from "@/lib/utils";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Pagination } from "@/components/ui/pagination";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { ProductType, SortBy } from "@/common/cmsEntities/productEntities";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import SortDrawer from "@/app/store/[category]/SortDrawer";
import { SearchFiltersDrawer } from "@/app/search/SearchFiltersDrawer";
import { keepPreviousData } from "@tanstack/react-query";

export default function SearchPage() {
  const { t } = useContent();
  const searchParams = useSearchParams();
  const router = useRouter();

  const { activeCurrency } = useActiveCurrency();
  const query = searchParams.get("q") || "";
  const productTypeParam = searchParams.get("type") || "";
  const categorySlug = searchParams.get("category") || "";
  const sortByParam = searchParams.get("sort") || SortBy.relevance;
  const [page, setPage] = useState(1);
  const perPage = 20;

  const productType: ProductType | undefined =
    productTypeParam === ProductType.physical || productTypeParam === ProductType.digital_voucher
      ? (productTypeParam as ProductType)
      : undefined;
  const sortBy = Object.values(SortBy).includes(sortByParam as SortBy)
    ? (sortByParam as SortBy)
    : SortBy.relevance;

  const { data: wishList } = useGetWishList({ currencyType: activeCurrency });

  const { data: productCategories } = useGetProductCategories({
    productType: productType ?? ProductType.physical,
  });

  const {
    data: searchResults,
    isLoading,
    isError,
  } = useGetAllProducts(
    {
      query,
      page,
      perPage,
      productType,
      categorySlug: categorySlug || undefined,
      sortBy,
    },
    {
      enabled: query.trim().length >= 2 || Boolean(categorySlug) || Boolean(productType),
      placeholderData: keepPreviousData,
    }
  );

  // Sync page state with URL; reset to 1 when query changes
  useEffect(() => {
    const urlPage = parseInt(searchParams.get("page") || "1", 10);
    setPage(Math.max(1, urlPage));
  }, [searchParams]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  // Track results once per (query + page)
  useEffect(() => {
    if (!query) return;
    if (isLoading || isError) return;
    if (!searchResults) return;

    trackSearchResultsViewed({
      query,
      currencyType: activeCurrency,
      page,
      perPage,
      results_count: searchResults.data?.length || 0,
      total_count: searchResults.meta?.totalCount,
    });
  }, [activeCurrency, isError, isLoading, page, perPage, query, searchResults]);

  // Format total count for display
  const formattedTotal = searchResults?.meta?.totalCount
    ? formatPoints(searchResults.meta.totalCount)
    : "0";

  const products = (searchResults?.data || []).sort((a, b) => {
    const aInStock = a.lmsProductInfo?.isInStock ?? true;
    const bInStock = b.lmsProductInfo?.isInStock ?? true;
    if (aInStock === bInStock) return 0;
    return aInStock ? -1 : 1;
  });

  // Pagination
  const totalCount = searchResults?.meta?.totalCount ?? 0;
  const totalPages = Math.ceil(totalCount / perPage);

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(newPage));
    router.push(`/search?${params.toString()}`, { scroll: true });
  };

  const updateFilters = useCallback(
    (updates: { type?: string; category?: string; sort?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("page", "1");
      if (updates.type !== undefined) {
        if (updates.type) params.set("type", updates.type);
        else params.delete("type");
        params.delete("category");
      }
      if (updates.category !== undefined) {
        if (updates.category) params.set("category", updates.category);
        else params.delete("category");
      }
      if (updates.sort !== undefined) {
        if (updates.sort && updates.sort !== SortBy.relevance) params.set("sort", updates.sort);
        else params.delete("sort");
      }
      router.push(`/search?${params.toString()}`, { scroll: true });
    },
    [router, searchParams]
  );

  const sortOptions = [
    { label: t("category", "sortOptions.relevance"), value: SortBy.relevance },
    { label: t("category", "sortOptions.newestFirst"), value: SortBy.newestFirst },
    { label: t("category", "sortOptions.priceLowToHigh"), value: SortBy.priceLowToHigh },
    { label: t("category", "sortOptions.priceHighToLow"), value: SortBy.priceHighToLow },
  ];

  const categories = productCategories || [];

  // Breadcrumb: Home > searched word (or "Search" when no query)
  const breadcrumbItems = [
    { label: t("search", "breadcrumb.home"), href: "/" },
    { label: query || t("search", "breadcrumb.search"), href: undefined },
  ];

  return (
    <div>
      <Breadcrumb items={breadcrumbItems} />

      <main className="min-h-screen bg-white pb-20">
        {/* Search Header */}
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 pt-4 md:pt-8">
          {/* Results Count */}
          {query &&
            (() => {
              const totalCountNum = searchResults?.meta?.totalCount ?? 0;
              const pageProductCount = searchResults?.data?.length ?? 0;
              if (!isLoading && totalCountNum === 0) return null;
              return (
                <div className="text-sm text-gray-500 mb-6">
                  {isLoading
                    ? t("search", "searching")
                    : (() => {
                        const resultText =
                          totalCountNum === 1 ? t("search", "result") : t("search", "results");
                        const start = pageProductCount === 0 ? 0 : (page - 1) * perPage + 1;
                        const end = (page - 1) * perPage + pageProductCount;
                        const range =
                          pageProductCount === 0
                            ? "0"
                            : start === end
                              ? String(start)
                              : `${start}-${end}`;
                        return t("search", "resultsCountWithRange")
                          .replace("{range}", range)
                          .replace("{total}", formattedTotal)
                          .replace("{result}", resultText)
                          .replace("{query}", query);
                      })()}
                </div>
              );
            })()}

          {query && (
            <div className="hidden md:block mb-3 md:mb-6 space-y-2 md:space-y-0">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4 md:flex-wrap">
                {/* Product type pills - compact on mobile */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {[
                    { value: "", label: t("search", "filters.productType.all") },
                    {
                      value: ProductType.physical,
                      label: t("search", "filters.productType.products"),
                    },
                    {
                      value: ProductType.digital_voucher,
                      label: t("search", "filters.productType.vouchers"),
                    },
                  ].map((opt) => (
                    <button
                      key={opt.value || "all"}
                      type="button"
                      onClick={() => updateFilters({ type: opt.value })}
                      className={`px-3 py-1.5 md:px-4 md:py-2 text-xs md:text-sm font-medium rounded-full border transition-colors whitespace-nowrap ${
                        (!productTypeParam && !opt.value) || productTypeParam === opt.value
                          ? "bg-[#A11450] text-white border-[#A11450]"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Category + Sort - grid on mobile for alignment */}
                <div
                  className={`grid gap-2 md:contents ${productType ? "grid-cols-2" : "grid-cols-1"}`}
                >
                  {productType && (
                    <div className="min-w-0">
                      <DropdownMenu
                        menuItems={[
                          { label: t("search", "filters.categoryAll"), value: "" },
                          ...categories.map((c) => ({ label: c.name, value: c.slug })),
                        ]}
                        value={categorySlug || ""}
                        onChange={(v) => updateFilters({ category: v || "" })}
                        triggerPrefix={t("search", "filters.category")}
                        placeholder={t("search", "filters.categoryAll")}
                        showCheckbox={false}
                        classNames={{
                          trigger:
                            "min-w-0 w-full !min-w-0 p-2 text-xs md:p-3 md:text-sm md:min-w-[10rem]",
                        }}
                      />
                    </div>
                  )}
                  <div className="min-w-0 md:ml-auto">
                    <DropdownMenu
                      menuItems={sortOptions}
                      value={sortBy}
                      onChange={(v) => updateFilters({ sort: v || "" })}
                      modal={false}
                      triggerPrefix={t("search", "filters.sortBy")}
                      placeholder={t("category", "sortOptions.relevance")}
                      showCheckbox={false}
                      classNames={{
                        trigger:
                          "min-w-0 w-full !min-w-0 p-2 text-xs md:p-3 md:text-sm md:min-w-[10rem]",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Loading State - Product card skeleton matching ProductCard layout (aspect 4/5 mobile, 3/2 md+) */}
          {isLoading && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="flex flex-col h-full">
                  <div className="bg-[#F3F5F7] rounded-md md:rounded-lg overflow-hidden mb-2 md:mb-3">
                    <div className="aspect-[4/5] md:aspect-[3/2] w-full">
                      <DsSkeleton
                        variant="rectangular"
                        animation="wave"
                        sx={{
                          width: "100%",
                          height: "100%",
                          borderRadius: 0,
                        }}
                      />
                    </div>
                  </div>
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "90%",
                      height: 14,
                      mb: 1,
                    }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "55%",
                      height: 18,
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {isError && (
            <div className="text-center py-10">
              <p className="text-gray-500">{t("search", "error.title")}</p>
              <p className="text-gray-400 text-sm mt-2">{t("search", "error.description")}</p>
            </div>
          )}

          {/* No Results */}
          {!isLoading && !isError && query && products.length === 0 && (
            <div className="text-center py-12">
              <p className="text-xl text-gray-600 mb-2">
                {t("search", "noResults.title", { query: query })}
              </p>
              <p className="text-gray-500">{t("search", "noResults.description")}</p>

              <div className="mt-6">
                <Link href="/" className="text-[#A11450] hover:underline font-medium">
                  {t("search", "noResults.returnHome")}
                </Link>
              </div>
            </div>
          )}

          {/* Results Grid */}
          {!isLoading && !isError && products.length > 0 && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                {products.map((product) => {
                  const isUnavailable = !!product.lmsProductInfo?.isUnavailable;
                  const isOutOfStock =
                    !isUnavailable && product.lmsProductInfo && !product.lmsProductInfo.isInStock;
                  return (
                    <div key={product.productId} className={isOutOfStock ? "opacity-50" : ""}>
                      <ProductCard
                        product={product}
                        wishListId={wishList?.get(product.productId)}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-8 flex justify-center">
                  <Pagination
                    currentPage={page}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </>
          )}

          {/* Show Empty State if no query */}
          {!query && !isLoading && (
            <div className="text-center py-12">
              <p className="text-xl text-gray-600 mb-2">{t("search", "emptyState.title")}</p>
              <p className="text-gray-500">{t("search", "emptyState.description")}</p>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Filter and Sort Bottom Bar - same pattern as product listing */}
      {query && (
        <div className="md:hidden fixed flex items-center bottom-0 left-0 right-0 bg-white divide-x divide-gray-200 border-t border-gray-200 z-10">
          <SearchFiltersDrawer
            productType={productTypeParam}
            categorySlug={categorySlug}
            categories={categories}
            onUpdate={(updates) =>
              updateFilters({
                type: updates.type,
                category: updates.category,
              })
            }
          />
          <SortDrawer
            sortOptions={sortOptions}
            value={sortBy}
            onChange={(value) => updateFilters({ sort: value || "" })}
          />
        </div>
      )}

      <ScrollToTopButton />
    </div>
  );
}
