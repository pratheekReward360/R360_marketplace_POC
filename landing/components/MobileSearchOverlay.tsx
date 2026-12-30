"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Image from "@/components/ImageWithFallback";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Loader2, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import useDebounce from "@/hooks/useDebounce";
import { useGetAllProducts } from "@/apis/cms/cmsApis";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { getCurrencyIconPath } from "@/lib/currencyIcons";
import { getProductDetailsRoute, properPath, sanitizeImageSrc } from "@/lib/pathUtils";
import { formatPoints } from "@/lib/utils";
import { Product } from "@/common/cmsEntities/productEntities";
import { SearchResultsSkeleton } from "@/components/SearchResultsSkeleton";
import { keepPreviousData } from "@tanstack/react-query";

interface MobileSearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

const MobileSearchOverlay: React.FC<MobileSearchOverlayProps> = ({ isOpen, onClose }) => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchTerm = useDebounce(searchQuery, 300);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get recent searches from localStorage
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

  const discoverCategories = [
    "Mobiles",
    "Watches",
    "Laptops",
    "Tablets",
    "Headphones",
    "Cameras",
    "Travel Bags",
  ];

  // Search for products using the API (skip when overlay closed)
  const {
    data: searchResults,
    isLoading,
    isError,
  } = useGetAllProducts(
    {
      query: debouncedSearchTerm,
      page: 1,
      perPage: 10, // Limit to a few results for quick preview
    },
    {
      enabled: isOpen && debouncedSearchTerm.trim().length >= 2,
      placeholderData: keepPreviousData,
    }
  );

  // Save search to recent searches
  const saveToRecentSearches = useCallback(
    (term: string, resultImage: string = properPath("/placeholder.svg")) => {
      if (!term.trim()) return;

      try {
        const searches = getRecentSearches();

        // Check if the search already exists
        const existingIndex = searches.findIndex(
          (s: any) => s.name.toLowerCase() === term.toLowerCase()
        );

        // If it exists, remove it so we can put it at the beginning
        if (existingIndex !== -1) {
          searches.splice(existingIndex, 1);
        }

        // Add the new search at the beginning
        const newSearch = {
          id: Date.now(),
          name: term,
          image: resultImage,
        };

        // Add to beginning, limit to 5 recent searches
        const updatedSearches = [newSearch, ...searches].slice(0, 5);

        localStorage.setItem("recentSearches", JSON.stringify(updatedSearches));
        setRecentSearches(updatedSearches);
      } catch (error) {}
    },
    []
  );

  // Navigate to a product
  const navigateToProduct = useCallback(
    (product: Product) => {
      if (!product?.category || !product?.sku) return;

      // Save to recent searches
      saveToRecentSearches(product.name, sanitizeImageSrc(product.image) || undefined);

      // Close the search overlay
      onClose();

      router.push(getProductDetailsRoute(product));
    },
    [onClose, router, saveToRecentSearches]
  );

  // Navigate to search results page with query
  const navigateToSearchResults = useCallback(() => {
    if (!searchQuery.trim()) return;

    // Save to recent searches
    saveToRecentSearches(searchQuery);

    // Close the search overlay
    onClose();

    // Navigate to search results page (you'd need to implement this page)
    router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
  }, [onClose, router, saveToRecentSearches, searchQuery]);

  // Handle category click - set search query to trigger search in overlay
  const handleCategoryClick = (category: string) => {
    setSearchQuery(category);
    // Focus the input to show the search results
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Handle recent search click
  const handleRecentSearchClick = (item: any) => {
    setSearchQuery(item.name);
    saveToRecentSearches(item.name, sanitizeImageSrc(item.image) || undefined);
  };

  // Clear search input
  const clearSearch = () => {
    setSearchQuery("");
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Focus input when overlay opens; sync with URL when on search page; clear when navigating away
  useEffect(() => {
    if (isOpen && inputRef.current) {
      // Small delay to ensure the overlay is rendered
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }

    if (!isOpen) {
      setSearchQuery("");
    } else if (pathname === "/search") {
      const q = searchParams.get("q");
      setSearchQuery(q ?? "");
    } else {
      setSearchQuery("");
    }
  }, [isOpen, pathname, searchParams]);

  // Handle enter key press
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      navigateToSearchResults();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-white"
        >
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3">
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="absolute left-2 top-1/2 transform -translate-y-1/2 z-10 p-1 h-auto"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="relative">
                <Input
                  ref={inputRef}
                  type="text"
                  placeholder={t("common", "search.placeholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-12 pr-10 py-2 w-full border border-gray-300 rounded-md focus:border-[#A11450] focus:ring-1 focus:ring-[#A11450]"
                />
                {isLoading ? (
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                    <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
                  </div>
                ) : searchQuery ? (
                  <button
                    onClick={clearSearch}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2"
                  >
                    <X className="h-5 w-5 text-gray-400" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {debouncedSearchTerm && isLoading && (
              <div className="px-4 py-6 border-b border-gray-100">
                <SearchResultsSkeleton />
              </div>
            )}

            {/* Search Results */}
            {debouncedSearchTerm &&
              !isLoading &&
              searchResults &&
              searchResults.data &&
              searchResults.data.length > 0 && (
                <div className="px-4 py-6 border-b border-gray-100">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-foreground">
                      {t("common", "search.searchResults")}
                    </h3>
                    <Button
                      variant="link"
                      className="text-sm text-[#A11450] font-medium"
                      onClick={navigateToSearchResults}
                    >
                      {t("common", "search.viewAll")}
                    </Button>
                  </div>
                  <div className="space-y-4">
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
                          !isUnavailable &&
                          product.lmsProductInfo &&
                          !product.lmsProductInfo.isInStock;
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
                            <div className="w-14 h-14 bg-gray-100 rounded-md flex items-center justify-center relative overflow-hidden">
                              <Image
                                src={
                                  sanitizeImageSrc(product.image) || properPath("/placeholder.svg")
                                }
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
                                  <p
                                    className="text-xs text-gray-500 truncate"
                                    title={product.brand}
                                  >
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

            {/* No Results Message with Image and Discover */}
            {debouncedSearchTerm &&
              searchResults &&
              searchResults.data &&
              searchResults.data.length === 0 &&
              !isLoading && (
                <div className="px-4 py-6">
                  {/* No Results Image and Message */}
                  <div className="flex flex-col items-center justify-center py-8">
                    <div className="mb-4">
                      <Image
                        src={properPath("/assets/search-no-results.png")}
                        alt={t("search", "noResults.imageAlt")}
                        width={120}
                        height={120}
                        className="object-contain"
                      />
                    </div>
                    <p className="text-gray-900 text-base font-medium text-center mb-2 px-8">
                      {t("common", "search.noProductsFound", { query: debouncedSearchTerm })}
                    </p>
                  </div>

                  {/* Discover Categories */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4 text-foreground">
                      {t("common", "search.discover")}
                    </h3>
                    <div className="flex flex-wrap gap-3">
                      {discoverCategories.map((category, index) => (
                        <Button
                          key={index}
                          variant="outline"
                          size="sm"
                          className="rounded-full border-gray-300 text-foreground hover:bg-gray-50"
                          onClick={() => handleCategoryClick(category)}
                        >
                          {category}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

            {/* Loading Error */}
            {debouncedSearchTerm && isError && (
              <div className="px-4 py-10 text-center">
                <p className="text-gray-500">{t("common", "search.somethingWentWrong")}</p>
                <p className="text-gray-400 text-sm mt-2">{t("common", "search.pleaseTryAgain")}</p>
              </div>
            )}

            {/* Default Content - Show when no search is active */}
            {!debouncedSearchTerm && (
              <div className="px-4 py-6">
                {/* Recent Searches */}
                {recentSearches.length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-lg font-semibold mb-4 text-foreground">
                      {t("common", "search.recentSearches")}
                    </h3>
                    <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                      {recentSearches.map((item: any) => (
                        <div
                          key={item.id}
                          className="flex flex-col items-center cursor-pointer"
                          onClick={() => handleRecentSearchClick(item)}
                        >
                          <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mb-2 overflow-hidden">
                            <img
                              src={
                                sanitizeImageSrc(item.image) ||
                                properPath("/assets/product-image-unavailable.png")
                              }
                              alt={item.name}
                              className="w-12 h-12 object-contain rounded"
                              onError={(e) => {
                                // Fallback to default image on error
                                const target = e.target as HTMLImageElement;
                                const defaultImage = properPath(
                                  "/assets/product-image-unavailable.png"
                                );
                                // Only update if not already showing the default image
                                if (!target.src.endsWith(defaultImage)) {
                                  target.src = defaultImage;
                                  target.onerror = null; // Prevent infinite loop
                                }
                              }}
                            />
                          </div>
                          <span
                            className="text-sm text-center max-w-[80px] truncate text-foreground"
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
                  <h3 className="text-lg font-semibold mb-4 text-foreground">
                    {t("common", "search.discover")}
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    {discoverCategories.map((category, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        className="rounded-full border-gray-300 text-foreground hover:bg-gray-50"
                        onClick={() => handleCategoryClick(category)}
                      >
                        {category}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MobileSearchOverlay;
