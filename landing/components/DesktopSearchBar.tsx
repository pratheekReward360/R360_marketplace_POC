"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Image from "@/components/ImageWithFallback";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Search as SearchIcon, X } from "lucide-react";
import useDebounce from "@/hooks/useDebounce";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { getCurrencyIconPath } from "@/lib/currencyIcons";
import { getProductDetailsRoute, properPath, sanitizeImageSrc } from "@/lib/pathUtils";
import { SearchResultsSkeleton } from "@/components/SearchResultsSkeleton";
import { formatPoints } from "@/lib/utils";
import { keepPreviousData } from "@tanstack/react-query";

interface DesktopSearchBarProps {
  className?: string;
}

const DesktopSearchBar: React.FC<DesktopSearchBarProps> = ({ className = "" }) => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  // Sync search bar with URL when on search results page; clear when navigating away
  useEffect(() => {
    if (pathname === "/search") {
      const q = searchParams.get("q");
      setSearchQuery(q ?? "");
    } else {
      setSearchQuery("");
    }
  }, [pathname, searchParams]);
  const debouncedSearchTerm = useDebounce(searchQuery, 300);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Discover categories (same as mobile)
  const discoverCategories = [
    "Mobiles",
    "Watches",
    "Laptops",
    "Tablets",
    "Headphones",
    "Cameras",
    "Travel Bags",
  ];

  // Get recent searches from localStorage (same as mobile)
  const getRecentSearches = () => {
    if (typeof window === "undefined") return [];

    try {
      const savedSearches = localStorage.getItem("recentSearches");
      return savedSearches ? JSON.parse(savedSearches) : [];
    } catch (error) {
      return [];
    }
  };

  const [recentSearches, setRecentSearches] = useState(() => getRecentSearches());

  // Skip typeahead fetch on /search — the results page already loads products.
  const isOnSearchPage = pathname === "/search";
  const {
    data: searchResults,
    isLoading,
    isError,
  } = useGetAllProducts(
    {
      query: debouncedSearchTerm,
      page: 1,
      perPage: 10,
    },
    {
      enabled: !isOnSearchPage && debouncedSearchTerm.trim().length >= 2,
      placeholderData: keepPreviousData,
    }
  );

  // Save search to recent searches (same as mobile)
  const saveToRecentSearches = useCallback(
    (term: string, resultImage: string = properPath("/placeholder.svg")) => {
      if (!term.trim()) return;

      try {
        const searches = getRecentSearches();

        const existingIndex = searches.findIndex(
          (s: any) => s.name.toLowerCase() === term.toLowerCase()
        );

        if (existingIndex !== -1) {
          searches.splice(existingIndex, 1);
        }

        const newSearch = {
          id: Date.now(),
          name: term,
          image: resultImage,
        };

        const updatedSearches = [newSearch, ...searches].slice(0, 5);
        localStorage.setItem("recentSearches", JSON.stringify(updatedSearches));
        setRecentSearches(updatedSearches);
      } catch (error) {}
    },
    []
  );

  // Navigate to a product (same as mobile)
  const navigateToProduct = useCallback(
    (product: any) => {
      if (!product?.productId || !product?.slug) return;

      saveToRecentSearches(product.name, sanitizeImageSrc(product.image) || undefined);
      setSearchQuery("");
      setIsFocused(false); // Close dropdown when navigating to product

      router.push(getProductDetailsRoute(product));
    },
    [router, saveToRecentSearches]
  );

  // Navigate to search results page (same as mobile)
  const navigateToSearchResults = useCallback(() => {
    if (!searchQuery.trim()) return;

    saveToRecentSearches(searchQuery);
    const query = searchQuery; // Store query before clearing
    setSearchQuery("");
    setIsFocused(false);
    inputRef.current?.blur();

    // Use setTimeout to ensure state updates before navigation
    setTimeout(() => {
      router.push(`/search?q=${encodeURIComponent(query)}`);
    }, 0);
  }, [router, saveToRecentSearches, searchQuery]);

  // Handle category click - set search query to trigger search
  const handleCategoryClick = (category: string) => {
    setSearchQuery(category);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Handle recent search click
  const handleRecentSearchClick = (item: any) => {
    setSearchQuery(item.name);
    saveToRecentSearches(item.name, sanitizeImageSrc(item.image) || undefined);
    // Update recent searches state
    setRecentSearches(getRecentSearches());
  };

  // Handle enter key press
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      navigateToSearchResults();
    } else if (e.key === "Escape") {
      setIsFocused(false);
      setSearchQuery("");
      inputRef.current?.blur();
    }
  };

  // Clear search input
  const clearSearch = () => {
    setSearchQuery("");
    setIsFocused(true); // Keep focus after clearing
    inputRef.current?.focus();
  };

  // Close dropdown when clicking outside or scrolling/resizing
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsFocused(false);
      }
    };

    const handleScrollOrResize = (event: Event) => {
      if (!isFocused) return;

      const target = event.target as HTMLElement;
      const isSelfScroll =
        target &&
        typeof target.closest === "function" &&
        target.closest("[data-slot='search-dropdown-content']");

      if (isSelfScroll) {
        return;
      }
      setIsFocused(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, { capture: true, passive: true });
    window.addEventListener("resize", handleScrollOrResize, { capture: true, passive: true });

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, { capture: true });
      window.removeEventListener("resize", handleScrollOrResize, { capture: true });
    };
  }, [isFocused]);

  // Show dropdown when focused, and either:
  // 1. There's a search query with results, OR
  // 2. There's no search query (to show Discover/Recent searches), OR
  // 3. There's a search query with no results (to show no results message)
  const hasSearchResults =
    debouncedSearchTerm && searchResults?.data && searchResults.data.length > 0;
  const hasNoResults =
    debouncedSearchTerm &&
    searchResults &&
    searchResults.data &&
    searchResults.data.length === 0 &&
    !isLoading;
  const isSearchingWithTerm = debouncedSearchTerm && isLoading;
  const showDropdown =
    !isOnSearchPage &&
    isFocused &&
    (hasSearchResults || !searchQuery.trim() || hasNoResults || isSearchingWithTerm);

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 lg:h-5 lg:w-5 text-gray-400 z-10" />
        <Input
          ref={inputRef}
          type="text"
          placeholder={t("common", "search.placeholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          className="pl-10 pr-10 h-10 w-full bg-white border border-gray-300 rounded-full text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-300 focus:ring-0 focus-visible:ring-0"
        />
        {isLoading ? (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
          </div>
        ) : searchQuery ? (
          <button
            onClick={clearSearch}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 hover:bg-gray-200 rounded-full p-1 transition-colors"
          >
            <X className="h-4 w-4 text-gray-400" />
          </button>
        ) : null}
      </div>

      {/* Search Results Dropdown */}
      {showDropdown && (
        <div
          ref={dropdownRef}
          data-slot="search-dropdown-content"
          className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg max-h-[70vh] overflow-y-auto overscroll-contain z-50"
        >
          {/* Search Results Skeleton - when loading with search term */}
          {isSearchingWithTerm && (
            <div className="p-4">
              <SearchResultsSkeleton compact />
            </div>
          )}

          {/* Search Results - Only show when there are actual results */}
          {hasSearchResults && (
            <div className="p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-semibold text-gray-900">
                  {t("common", "search.searchResults")}
                </h3>
                <button
                  onClick={navigateToSearchResults}
                  className="text-sm text-[#A11450] font-medium hover:underline"
                >
                  {t("common", "search.viewAll")}
                </button>
              </div>
              <div className="space-y-2">
                {(searchResults.data || [])
                  .sort((a, b) => {
                    const aInStock = a.lmsProductInfo?.isInStock ?? true;
                    const bInStock = b.lmsProductInfo?.isInStock ?? true;
                    if (aInStock === bInStock) return 0;
                    return aInStock ? -1 : 1;
                  })
                  .map((product) => {
                    const { productCurrencies } = product.lmsProductInfo || {};
                    const isUnavailable = !!product.lmsProductInfo?.isUnavailable;
                    const isOutOfStock =
                      !isUnavailable && product.lmsProductInfo && !product.lmsProductInfo.isInStock;
                    const points = productCurrencies?.[activeCurrency]?.productCurrencyValue;
                    const currencyLabel =
                      activeCurrency === CurrencyType.EDGEMiles
                        ? t("common", "currency.miles")
                        : t("common", "currency.points");
                    return (
                      <div
                        key={product.productId}
                        className={`flex items-center gap-3 p-2 rounded-lg transition ${
                          isUnavailable
                            ? "opacity-70 cursor-not-allowed"
                            : isOutOfStock
                              ? "opacity-50 cursor-pointer hover:bg-gray-50"
                              : "cursor-pointer hover:bg-gray-50"
                        }`}
                        onClick={() => {
                          if (isUnavailable) return;
                          navigateToProduct(product);
                        }}
                        aria-disabled={isUnavailable}
                      >
                        <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center flex-shrink-0 relative overflow-hidden">
                          <Image
                            src={product.image || properPath("/placeholder.svg")}
                            alt={product.name}
                            width={40}
                            height={40}
                            className="object-contain"
                          />
                          {isUnavailable && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/45 px-0.5">
                              <span className="text-[8px] font-semibold text-white leading-tight text-center">
                                {t("product", "productCard.productNotFound")}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4
                            className="text-sm font-medium text-gray-900 truncate"
                            title={product.name}
                          >
                            {product.name}
                          </h4>
                          {!isUnavailable && (
                            <>
                              <p className="text-xs text-gray-500 truncate" title={product.brand}>
                                {product.brand}
                              </p>
                              <p className="text-sm font-semibold text-[#A11450] flex items-center gap-1">
                                <img
                                  src={getCurrencyIconPath(activeCurrency)}
                                  alt={currencyLabel}
                                  width={14}
                                  height={14}
                                />
                                {formatPoints(points ?? 0)}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Default Content - Show when no search query or no results */}
          {!hasSearchResults && !searchQuery.trim() && (
            <div className="p-4">
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold mb-3 text-gray-900">
                    {t("common", "search.recentSearches")}
                  </h3>
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {recentSearches.map((item: any) => (
                      <div
                        key={item.id}
                        className="flex flex-col items-center cursor-pointer flex-shrink-0"
                        onClick={() => handleRecentSearchClick(item)}
                      >
                        <div className="w-14 h-14 bg-gray-100 rounded-lg flex items-center justify-center mb-2 overflow-hidden">
                          <img
                            src={
                              sanitizeImageSrc(item.image) ||
                              properPath("/assets/product-image-unavailable.png")
                            }
                            alt={item.name}
                            className="w-10 h-10 object-contain rounded"
                            onError={(e) => {
                              // Fallback to default image on error
                              const target = e.target as HTMLImageElement;
                              const defaultImage = properPath(
                                "/assets/product-image-unavailable.png"
                              );
                              if (!target.src.endsWith(defaultImage)) {
                                target.src = defaultImage;
                                target.onerror = null; // Prevent infinite loop
                              }
                            }}
                          />
                        </div>
                        <span
                          className="text-xs text-center max-w-[70px] truncate text-gray-700"
                          title={item.name}
                        >
                          {item.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Discover Categories */}
              <div>
                <h3 className="text-sm font-semibold mb-3 text-gray-900">
                  {t("common", "search.discover")}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {discoverCategories.map((category, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      className="rounded-full border-gray-300 text-gray-700 hover:bg-gray-50 text-xs"
                      onClick={() => handleCategoryClick(category)}
                    >
                      {category}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* No Results Message with Image and Discover - Only show when there's a search query but no results */}
          {debouncedSearchTerm &&
            searchResults &&
            searchResults.data &&
            searchResults.data.length === 0 &&
            !isLoading && (
              <div>
                {/* No Results Image and Message - Side by side */}
                <div className="flex items-center gap-4 py-4 px-4">
                  <div className="flex-shrink-0">
                    <Image
                      src={properPath("/assets/search-no-results.png")}
                      alt={t("search", "noResults.imageAlt")}
                      width={80}
                      height={80}
                      className="object-contain"
                    />
                  </div>
                  <p className="text-gray-900 text-sm font-medium flex-1">
                    {t("common", "search.noProductsFound", { query: debouncedSearchTerm })}
                  </p>
                </div>

                {/* Separator - Full width */}
                <div className="border-t border-gray-200 w-full"></div>

                {/* Discover Categories */}
                <div>
                  <h3 className="text-sm font-semibold mb-3 text-gray-900 pt-4 px-4 pb-2">
                    {t("common", "search.discover")}
                  </h3>
                  <div className="flex flex-wrap gap-2 px-4 pb-6">
                    {discoverCategories.map((category, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        className="rounded-full border-gray-300 text-gray-700 hover:bg-gray-50 text-xs"
                        onClick={() => handleCategoryClick(category)}
                      >
                        {category}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}

          {/* Error State */}
          {debouncedSearchTerm && isError && searchQuery.trim() && (
            <div className="p-8 text-center">
              <p className="text-gray-500">{t("common", "search.somethingWentWrong")}</p>
              <p className="text-gray-400 text-sm mt-1">{t("common", "search.pleaseTryAgain")}</p>
            </div>
          )}

          {/* Loading State (while typing before debounce) */}
          {searchQuery && !debouncedSearchTerm && (
            <div className="p-8 text-center">
              <Loader2 className="h-6 w-6 text-gray-400 animate-spin mx-auto" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DesktopSearchBar;
