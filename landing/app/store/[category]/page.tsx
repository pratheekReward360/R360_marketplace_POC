"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import ProductCard from "@/components/ProductCard";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Product, ProductType, SortBy } from "@/common/cmsEntities/productEntities";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import {
  useGetAllProducts,
  useGetAvailableProductFilters,
  useGetProductCategories,
} from "@/apis/cms/cmsApis";
import { useGetWishList } from "@/apis/lms/wishlistApis";
import { DsSkeleton } from "@am92/react-design-system";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import SortDrawer from "@/app/store/[category]/SortDrawer";
import FiltersDrawer from "@/app/store/[category]/FiltersDrawer";
import { useProductFilters } from "@/app/store/[category]/useProductFilters";
import ProductFilters from "@/app/store/[category]/ProductFilters";
import { titleCase } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { trackCategoryFiltersChanged, trackCategoryViewed } from "@/lib/analytics/events";
import ApiErrorView from "@/components/ApiErrorView";

export default function CategoryPage() {
  const { t } = useContent();

  const sortByOptions = [
    {
      label: t("category", "sortOptions.relevance"),
      value: SortBy.relevance,
    },
    {
      label: t("category", "sortOptions.newestFirst"),
      value: SortBy.newestFirst,
    },
    {
      label: t("category", "sortOptions.priceLowToHigh"),
      value: SortBy.priceLowToHigh,
    },
    {
      label: t("category", "sortOptions.priceHighToLow"),
      value: SortBy.priceHighToLow,
    },
  ];
  const params = useParams();
  const categorySlug = params.category as string;
  const isNewListing = categorySlug === "new";

  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();

  const { filters, setFilters, clearFilters, lastCategorySlug, setLastCategorySlug } =
    useProductFilters();
  const didViewRef = React.useRef(false);
  const lastFiltersRef = React.useRef<string>("");

  // State for infinite scroll
  const [products, setProducts] = React.useState<Product[]>([]);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(true);
  const [totalProducts, setTotalProducts] = React.useState(0);
  const observerTarget = React.useRef<HTMLDivElement>(null);

  const { data: productCategories } = useGetProductCategories({
    productType: ProductType.physical,
  });
  const { data: availableFilters, isFetching: isFetchingFilters } = useGetAvailableProductFilters({
    categorySlug,
  });

  // Use infinite scroll page for both mobile and desktop
  const {
    data: productsData,
    isFetching: isFetchingProducts,
    isError: isProductsError,
    refetch: refetchProducts,
  } = useGetAllProducts({
    ...filters,
    page: page,
    ...(isNewListing ? { isNew: true } : { categorySlug }),
    productType: ProductType.physical,
  });

  // CMS categories for dropdown
  const cmsCategories = productCategories || [];

  const { data: wishList } = useGetWishList({ currencyType: activeCurrency });

  // Scroll to top if not already at top (for filter/category changes)
  const scrollToTopIfNeeded = React.useCallback(() => {
    const scrollY = window.scrollY || document.documentElement.scrollTop;
    if (scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const subCategorySlugsDep = (filters.subCategorySlugs ?? []).join(",");
  const brandSlugsDep = (filters.brandSlugs ?? []).join(",");

  // Reset products when filters change or category changes
  React.useEffect(() => {
    setProducts([]);
    setPage(1);
    setHasMore(true);
    setTotalProducts(0);
    // Scroll to top when filters/category change
    scrollToTopIfNeeded();
  }, [
    categorySlug,
    filters.sortBy,
    subCategorySlugsDep,
    brandSlugsDep,
    filters.minPrice,
    filters.maxPrice,
    scrollToTopIfNeeded,
  ]);

  React.useEffect(() => {
    if (!categorySlug) return;

    if (!lastCategorySlug) {
      setLastCategorySlug(categorySlug);
      return;
    }

    if (lastCategorySlug !== categorySlug) {
      clearFilters();
      setLastCategorySlug(categorySlug);
    }
  }, [categorySlug, lastCategorySlug, clearFilters, setLastCategorySlug]);

  // Category view (once per category slug)
  React.useEffect(() => {
    didViewRef.current = false;
  }, [categorySlug]);

  React.useEffect(() => {
    if (didViewRef.current) return;
    didViewRef.current = true;

    trackCategoryViewed({
      category_slug: categorySlug,
      product_type: ProductType.physical,
      filters: {
        sortBy: filters.sortBy,
        subCategorySlugs: filters.subCategorySlugs,
        brandSlugs: filters.brandSlugs,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        perPage: filters.perPage,
      },
    });
  }, [categorySlug, filters]);

  // Track filter changes (dedup by serialized filters)
  React.useEffect(() => {
    const snapshot = JSON.stringify({
      sortBy: filters.sortBy,
      subCategorySlugs: filters.subCategorySlugs || [],
      brandSlugs: filters.brandSlugs || [],
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      perPage: filters.perPage,
    });

    if (lastFiltersRef.current === snapshot) return;
    if (lastFiltersRef.current) {
      trackCategoryFiltersChanged({
        category_slug: categorySlug,
        filters: JSON.parse(snapshot) as Record<string, unknown>,
      });
    }
    lastFiltersRef.current = snapshot;
  }, [categorySlug, filters]);

  // Update products when new data arrives
  React.useEffect(() => {
    if (productsData?.data) {
      const newProducts = productsData.data.filter(
        (it) => !!it.lmsProductInfo?.productCurrencies[activeCurrency]
      );

      if (page === 1) {
        // First page - replace all products
        setProducts(newProducts);
      } else {
        // Subsequent pages - append products
        setProducts((prev) => {
          // Avoid duplicates
          const existingIds = new Set(prev.map((p) => p.productId));
          const uniqueNew = newProducts.filter((p) => !existingIds.has(p.productId));
          return [...prev, ...uniqueNew];
        });
      }

      // Check if there are more products
      const totalCount = productsData.meta?.totalCount || 0;
      const loadedProducts = page * (filters.perPage ?? 20);
      setHasMore(loadedProducts < totalCount);
      setTotalProducts(totalCount);
    }
  }, [productsData, page, filters.perPage, activeCurrency]);

  // Intersection Observer for infinite scroll (works for both mobile and desktop)
  React.useEffect(() => {
    if (!hasMore || isFetchingProducts) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isFetchingProducts) {
          setPage((prev) => prev + 1);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px 800px 0px" }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [hasMore, isFetchingProducts]);

  // Handle category change navigation
  const handleCategoryNavigation = (newCategory: string) => {
    if (newCategory && newCategory !== categorySlug) {
      clearFilters();
      scrollToTopIfNeeded();
      router.push(`/store/${newCategory}`);
    }
  };

  const allProducts = React.useMemo(
    () =>
      [...products].sort((a, b) => {
        const aInStock = a.lmsProductInfo?.isInStock ?? true;
        const bInStock = b.lmsProductInfo?.isInStock ?? true;
        if (aInStock === bInStock) return 0;
        return aInStock ? -1 : 1; // in-stock first
      }),
    [products]
  );

  if (isFetchingFilters) {
    return (
      <main className="min-h-screen bg-white">
        <Breadcrumb
          className="page-main-container--full xl:px-16! 2xl:px-24!"
          items={[
            { label: "Home", href: "/" },
            { label: "Store", href: "/store" },
            { label: titleCase(categorySlug || "Category", "-") },
          ]}
        />
        <div className="page-main-container page-main-container--full px-5 sm:px-0 xl:px-16! 2xl:px-24! flex flex-row gap-8">
          {/* Filters Skeleton */}
          <div className="hidden md:block w-64">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: "100%",
                height: "32px",
                mb: 3,
              }}
            />
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="mb-6">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "60%",
                    height: "20px",
                    mb: 2,
                  }}
                />
                {Array.from({ length: 3 }).map((_, idx) => (
                  <DsSkeleton
                    key={idx}
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: "100%",
                      height: "40px",
                      borderRadius: "4px",
                      mb: 1,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          {/* Products Skeleton */}
          <section className="flex-1">
            <div className="hidden md:flex items-center justify-between mb-6">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "200px",
                  height: "40px",
                  borderRadius: "6px",
                }}
              />
              <div className="flex items-center gap-2">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{
                    width: "120px",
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
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6 xl:gap-8 pb-4 md:pb-8">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="p-0.5 md:p-1 flex flex-col">
                  <div className="w-full aspect-[4/5] md:aspect-[3/2] mb-2 md:mb-3">
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{
                        width: "100%",
                        height: "100%",
                        borderRadius: { xs: "6px", md: "8px" },
                      }}
                    />
                  </div>
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "90%", height: { xs: "14px", md: "16px" }, mb: 0.5 }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "50%", height: { xs: "14px", md: "16px" } }}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (isProductsError && page === 1 && products.length === 0) {
    return (
      <main className="min-h-screen bg-white">
        <Breadcrumb
          className="page-main-container--full xl:px-16! 2xl:px-24!"
          items={[
            { label: "Home", href: "/" },
            { label: "Store", href: "/store" },
            { label: titleCase(categorySlug || "Category", "-") },
          ]}
        />
        <ApiErrorView
          onRetry={() => {
            void refetchProducts();
          }}
          continueHref="/store"
          continueLabel={
            t("product", "productPage.backToListing") || t("error", "continueShopping")
          }
        />
      </main>
    );
  }

  const categoryOptions = cmsCategories.map((category) => ({
    label: category.name,
    value: category.slug,
    icon: category.imageUrl,
  }));

  return (
    <main className="min-h-screen bg-white">
      <Breadcrumb
        className="page-main-container--full xl:px-16! 2xl:px-24!"
        items={[
          { label: "Home", href: "/" },
          { label: "Store", href: "/store" },
          { label: titleCase(categorySlug || "Category", "-") },
        ]}
      />

      {/* Main content */}
      <div className="page-main-container page-main-container--full px-4 pt-5 md:pt-0 sm:px-0 xl:px-16! 2xl:px-24! flex flex-row gap-8">
        {/* Desktop Filters sidebar */}
        <ProductFilters availableFilters={availableFilters} />

        {/* Products section */}
        <section className="flex-1">
          {/* Header with category dropdown and sort */}
          <div className="hidden md:flex items-center justify-between mb-6">
            <div className="max-w-xs">
              {isNewListing ? (
                <h1 className="text-xl font-semibold truncate">
                  {t("store", "productCarousel.title")}
                </h1>
              ) : (
                <DropdownMenu
                  value={categorySlug}
                  menuItems={categoryOptions}
                  modal={false}
                  placeholder={t("category", "selectCategory")}
                  hideScrollbar={false}
                  showBottomScrollShadow={true}
                  onChange={(value) => handleCategoryNavigation(value!)}
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">
                {t("category", "productsFound", { totalProducts })}
              </span>
              <DropdownMenu
                value={filters.sortBy}
                menuItems={sortByOptions}
                modal={false}
                triggerPrefix={t("category", "sortBy")}
                showCheckbox={false}
                classNames={{
                  menuItem: "font-normal",
                  trigger: "!min-w-0 w-auto inline-flex",
                }}
                onChange={(value) => {
                  scrollToTopIfNeeded();
                  setFilters({
                    sortBy: value as SortBy,
                  });
                }}
              />
            </div>
          </div>

          {/* Products Grid */}
          {isFetchingProducts && page === 1 ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6 xl:gap-8 pb-4 md:pb-8">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="p-0.5 md:p-1 flex flex-col">
                  <div className="w-full aspect-[4/5] md:aspect-[3/2] mb-2 md:mb-3">
                    <DsSkeleton
                      variant="rectangular"
                      animation="wave"
                      sx={{
                        width: "100%",
                        height: "100%",
                        borderRadius: { xs: "6px", md: "8px" },
                      }}
                    />
                  </div>
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "90%", height: { xs: "14px", md: "16px" }, mb: 0.5 }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: "50%", height: { xs: "14px", md: "16px" } }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6 xl:gap-8 pb-4 md:pb-8">
              {allProducts.map((product) => {
                const isUnavailable = !!product.lmsProductInfo?.isUnavailable;
                const isOutOfStock =
                  !isUnavailable && product.lmsProductInfo && !product.lmsProductInfo.isInStock;
                return (
                  <div
                    className={`p-0.5 md:p-1 ${isOutOfStock ? "opacity-50" : ""}`}
                    key={product.productId}
                  >
                    <ProductCard
                      product={product}
                      wishListId={wishList?.get(product.productId)}
                      categorySlug={isNewListing ? undefined : categorySlug}
                      className="h-full"
                    />
                  </div>
                );
              })}
              {!isFetchingProducts && allProducts.length === 0 && (
                <div className="col-span-full text-center text-gray-500 py-8 md:py-16">
                  <p className="text-base md:text-lg font-medium">
                    {t("category", "noProductsFound")}
                  </p>
                  <p className="mt-2 text-sm md:text-base">
                    {t("category", "tryAdjustingFilters")}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Infinite Scroll Trigger & Loading */}
          <div ref={observerTarget} className="h-4" />
          {isFetchingProducts && page > 1 && (
            <div className="flex justify-center py-4">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6 xl:gap-8 w-full">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex flex-col">
                    <div className="w-full aspect-[4/5] md:aspect-[3/2] mb-2 md:mb-3">
                      <DsSkeleton
                        variant="rectangular"
                        animation="wave"
                        sx={{
                          width: "100%",
                          height: "100%",
                          borderRadius: { xs: "6px", md: "8px" },
                        }}
                      />
                    </div>
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: "90%", height: { xs: "14px", md: "16px" }, mb: 0.5 }}
                    />
                    <DsSkeleton
                      variant="text"
                      animation="wave"
                      sx={{ width: "50%", height: { xs: "14px", md: "16px" } }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Mobile Filter and Sort Bottom Bar */}
      {isFetchingFilters ? (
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
          <SortDrawer
            sortOptions={sortByOptions}
            value={filters.sortBy}
            onChange={(value) => setFilters({ sortBy: value as any })}
          />

          <FiltersDrawer availableFilters={availableFilters} />
        </div>
      )}

      <ScrollToTopButton />
    </main>
  );
}
