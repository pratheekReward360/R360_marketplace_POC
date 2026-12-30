"use client";

import Image from "@/components/ImageWithFallback";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { X } from "lucide-react";
import { CategoryRC, CategoryTileComponent } from "@/common/cmsEntities/edgeRewardsHome";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { useProductFilters } from "@/app/store/[category]/useProductFilters";
import { mediaUrl } from "@/lib/cms/strapiAdapter";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/bodyScrollLock";

interface CategoryGridProps {
  categoryTile: CategoryTileComponent | undefined;
  isLoading?: boolean;
}

export default function CategoryGrid({ categoryTile, isLoading }: CategoryGridProps) {
  const { t } = useContent();
  const router = useRouter();
  const { clearFilters } = useProductFilters();
  const [isPending, startTransition] = useTransition();
  const [showViewAll, setShowViewAll] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  useEffect(() => {
    if (!showViewAll) return;
    const scrollY = lockBodyScroll();
    return () => unlockBodyScroll(scrollY);
  }, [showViewAll]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();

    const mediaQuery = window.matchMedia("(max-width: 1280px)");
    const handleMediaQueryChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        // Apply 1280px specific behavior if needed
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleMediaQueryChange);
    }

    window.addEventListener("resize", checkMobile);

    if ("ontouchstart" in window || navigator.maxTouchPoints) {
      document.documentElement.classList.add("touch-device");
    }

    return () => {
      window.removeEventListener("resize", checkMobile);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleMediaQueryChange);
      }
    };
  }, []);

  const categories = categoryTile?.CategoryRC || [];
  const defaultImageUrl = mediaUrl(categoryTile?.image);

  const getCatImageUrl = (cat: any): string | undefined => mediaUrl(cat?.image) || undefined;

  const handleCategoryClick = (imageLink?: string) => {
    if (!imageLink) return;
    const route = `/store/${imageLink.toLowerCase()}`;
    clearFilters();
    setShowViewAll(false);
    startTransition(() => {
      router.push(route);
    });
  };

  const handleViewAllClick = () => {
    setShowViewAll(true);
  };

  const handleCloseViewAll = () => {
    setShowViewAll(false);
  };

  const AllCategoriesContent = ({ isMobileView = false }: { isMobileView?: boolean }) => {
    return (
      <div className="w-full h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-shrink-0">
          <h2 className={`font-semibold text-[#1a1a1a] ${isMobileView ? "text-2xl" : "text-xl"}`}>
            {t("store", "categoryGrid.title") || "Categories"}
          </h2>
          <button
            onClick={handleCloseViewAll}
            className="flex items-center justify-center w-8 h-8 rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors duration-200"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Categories Grid */}
        <div className="flex-1 overflow-y-auto">
          {categories.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              {t("store", "categoryGrid.noCategoriesAvailable")}
            </div>
          ) : (
            <div
              className={`grid ${
                isMobileView
                  ? "grid-cols-2 gap-x-4 gap-y-5"
                  : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-3 gap-y-4"
              }`}
            >
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleCategoryClick(category.imageLink || "")}
                  className="flex items-center gap-3 text-left cursor-pointer rounded-xl p-2 transition-colors duration-200 hover:bg-gray-50 active:bg-gray-100 group focus:outline-none"
                >
                  <div
                    className={`relative flex-shrink-0 rounded-xl bg-[#F5F5F5] overflow-hidden ${
                      isMobileView ? "w-[64px] h-[64px]" : "w-[60px] h-[60px]"
                    }`}
                  >
                    {getCatImageUrl(category) && (
                      <Image
                        src={getCatImageUrl(category)!}
                        alt={category.header}
                        fill
                        className="object-contain p-2 transition-transform duration-300 group-hover:scale-110"
                        sizes={isMobileView ? "64px" : "60px"}
                      />
                    )}
                  </div>
                  <span
                    className="min-w-0 flex-1 font-medium text-[#1a1a1a] text-sm leading-tight line-clamp-2"
                    title={category.header}
                  >
                    {category.header}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col w-full">
        {/* Desktop Skeleton */}
        <div className="hidden md:block w-full max-w-4xl mx-auto p-4">
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{
              width: "200px",
              height: "32px",
              mb: 3,
            }}
          />
          <div className="flex flex-wrap gap-3">
            {Array(9)
              .fill(0)
              .map((_, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col items-center ${
                    idx < 4 ? "w-[calc(50%-0.5rem)]" : "w-[calc(33.33%-0.67rem)]"
                  }`}
                >
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: "100%",
                      height: "80px",
                      borderRadius: "8px",
                      mb: 1,
                    }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "64px",
                      height: "16px",
                    }}
                  />
                </div>
              ))}
          </div>
        </div>

        {/* Mobile Skeleton */}
        <div className="md:hidden w-full px-4">
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{
              width: "150px",
              height: "24px",
              mb: 3,
              mt: 2,
            }}
          />

          {/* First row loading skeleton */}
          <div className="flex justify-between mb-3">
            {Array(4)
              .fill(0)
              .map((_, idx) => (
                <div
                  key={`row1-${idx}`}
                  className="flex flex-col items-center"
                  style={{
                    width: "calc(25% - 0.5rem)",
                    flexGrow: 0,
                    flexShrink: 0,
                  }}
                >
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: "100%",
                      aspectRatio: "1",
                      borderRadius: "8px",
                      mb: 1,
                    }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "64px",
                      height: "12px",
                    }}
                  />
                </div>
              ))}
          </div>

          {/* Second row loading skeleton */}
          <div className="flex justify-between">
            {Array(4)
              .fill(0)
              .map((_, idx) => (
                <div
                  key={`row2-${idx}`}
                  className="flex flex-col items-center"
                  style={{
                    width: "calc(25% - 0.5rem)",
                    flexGrow: 0,
                    flexShrink: 0,
                  }}
                >
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{
                      width: "100%",
                      aspectRatio: "1",
                      borderRadius: "8px",
                      mb: 1,
                    }}
                  />
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{
                      width: "64px",
                      height: "12px",
                    }}
                  />
                </div>
              ))}
          </div>
        </div>
      </div>
    );
  }

  if (!categoryTile || !categories.length) return null;

  const categoryCount = categories.length;
  const showViewAllTile = categoryCount >= 9;
  const usePairsLayout = categoryCount === 8;
  const desktopCategories = showViewAllTile ? categories.slice(0, 8) : categories;

  const firstRow = desktopCategories.slice(0, 2);
  const secondRow = desktopCategories.slice(2, 4);
  const thirdRow = usePairsLayout ? desktopCategories.slice(4, 6) : desktopCategories.slice(4, 7);
  const fourthRowCategories = usePairsLayout
    ? desktopCategories.slice(6, 8)
    : desktopCategories.slice(7, 8);

  const halfWidthFlexBasis = "calc(50% - clamp(6px, 0.6vw, 12px))";
  const thirdWidthFlexBasis = "calc(33.333% - clamp(8px, 0.8vw, 16px))";
  const bottomRowFlexBasis = usePairsLayout ? halfWidthFlexBasis : thirdWidthFlexBasis;

  const allMobileCards: CategoryRC[] = [...categories];

  if (categoryTile.subHeader && defaultImageUrl) {
    allMobileCards.push({
      id: "voucher" as any,
      header: "Vouchers",
      image: {
        data: {
          attributes: {
            url: defaultImageUrl,
          } as any,
        } as any,
      },
      imageLink: "vouchers",
    });
  }

  const showMobileViewAll = categoryCount >= 9;
  const mobileFirstRow = allMobileCards.slice(0, 4);
  const mobileSecondRow = showMobileViewAll
    ? allMobileCards.slice(4, 7)
    : allMobileCards.slice(4, 8);

  return (
    <div className="w-full">
      {/* Desktop modal */}
      {showViewAll && !isMobile && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={handleCloseViewAll}
          />
          <div className="relative bg-white rounded-2xl w-full max-w-4xl max-h-[80vh] mx-6 overflow-hidden shadow-2xl flex flex-col">
            <div className="p-8 flex flex-col h-full overflow-hidden">
              <AllCategoriesContent isMobileView={false} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom sheet */}
      {showViewAll && isMobile && (
        <>
          <div
            className="fixed inset-0 z-[9998] bg-black/50 backdrop-blur-sm"
            onClick={handleCloseViewAll}
          />
          <div className="fixed inset-x-0 bottom-0 z-[9999] bg-white rounded-t-2xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
            {/* Drag handle */}
            <div className="flex-shrink-0 w-full flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2">
              <AllCategoriesContent isMobileView={true} />
            </div>
          </div>
        </>
      )}

      {/* DESKTOP LAYOUT - Updated with proper dimensions */}
      <div className="hidden md:block space-y-5 lg:space-y-7">
        <h2 className="text-2xl lg:text-3xl font-semibold text-[#222] leading-8 lg:leading-9 tracking-normal font-lato">
          {categoryTile.header || t("store", "categoryGrid.discoverWhatSuitsYou")}
        </h2>

        <div className="w-full">
          <div className="mx-auto rounded border border-[#E4E4E4] bg-white px-3 py-3 md:px-4 md:py-4 lg:px-6 lg:py-6 w-full">
            <div
              className="flex flex-wrap"
              style={{
                gap: "clamp(12px, 1.2vw, 24px)",
              }}
            >
              {/* Top rows - 2 large tiles each */}
              {[...firstRow, ...secondRow].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryClick(cat.imageLink)}
                  onTouchStart={() => setActiveCardId(cat.id.toString())}
                  onTouchEnd={() => setActiveCardId(null)}
                  className={[
                    "rounded-lg border border-gray-100",
                    "bg-gray-50 hover:bg-[#FFDCD9] active:bg-[#FFDCD9]",
                    "transition-colors duration-200 pl-4",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500",
                    "lg:h-[100px]",
                    "group",
                  ].join(" ")}
                  style={{
                    height: "clamp(80px, 8vw, 100px)",
                    flexBasis: halfWidthFlexBasis,
                    flexGrow: 0,
                    flexShrink: 0,
                    WebkitTapHighlightColor: "transparent",
                  }}
                >
                  <div className="flex h-full items-center justify-between">
                    <span className="text-base lg:text-lg font-medium text-gray-900 text-left">
                      {cat.header}
                    </span>
                    <div
                      className="relative overflow-hidden"
                      style={{ width: "clamp(60px, 6vw, 80px)", height: "clamp(60px, 6vw, 80px)" }}
                    >
                      {getCatImageUrl(cat) && (
                        <Image
                          src={getCatImageUrl(cat)!}
                          alt={cat.header}
                          fill
                          className="object-contain transition-transform duration-300 group-hover:scale-[1.2]"
                          sizes="80px"
                        />
                      )}
                    </div>
                  </div>
                </button>
              ))}

              {/* Bottom rows: pairs layout (2,2) uses large tiles; otherwise medium (3,3) */}
              {[...thirdRow, ...fourthRowCategories].map((cat) =>
                usePairsLayout ? (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryClick(cat.imageLink)}
                    onTouchStart={() => setActiveCardId(cat.id.toString())}
                    onTouchEnd={() => setActiveCardId(null)}
                    className={[
                      "rounded-lg border border-gray-100",
                      "bg-gray-50 hover:bg-[#FFDCD9] active:bg-[#FFDCD9]",
                      "transition-colors duration-200 pl-4",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500",
                      "lg:h-[100px]",
                      "group",
                    ].join(" ")}
                    style={{
                      height: "clamp(80px, 8vw, 100px)",
                      flexBasis: halfWidthFlexBasis,
                      flexGrow: 0,
                      flexShrink: 0,
                      WebkitTapHighlightColor: "transparent",
                    }}
                  >
                    <div className="flex h-full items-center justify-between">
                      <span className="text-base lg:text-lg font-medium text-gray-900 text-left">
                        {cat.header}
                      </span>
                      <div
                        className="relative overflow-hidden"
                        style={{
                          width: "clamp(60px, 6vw, 80px)",
                          height: "clamp(60px, 6vw, 80px)",
                        }}
                      >
                        {getCatImageUrl(cat) && (
                          <Image
                            src={getCatImageUrl(cat)!}
                            alt={cat.header}
                            fill
                            className="object-contain transition-transform duration-300 group-hover:scale-[1.2]"
                            sizes="80px"
                          />
                        )}
                      </div>
                    </div>
                  </button>
                ) : (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryClick(cat.imageLink)}
                    onTouchStart={() => setActiveCardId(cat.id.toString())}
                    onTouchEnd={() => setActiveCardId(null)}
                    className={[
                      "rounded-lg border border-gray-100",
                      "bg-gray-50 hover:bg-[#FFDCD9] active:bg-[#FFDCD9]",
                      "transition-colors duration-200",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500",
                      "lg:h-[100px]",
                      "group",
                    ].join(" ")}
                    style={{
                      height: "clamp(80px, 8vw, 100px)",
                      flexBasis: thirdWidthFlexBasis,
                      flexGrow: 0,
                      flexShrink: 0,
                      WebkitTapHighlightColor: "transparent",
                    }}
                  >
                    <div className="flex h-full flex-col items-center justify-center">
                      <div
                        className="relative overflow-hidden"
                        style={{
                          width: "clamp(60px, 6vw, 80px)",
                          height: "clamp(60px, 6vw, 80px)",
                        }}
                      >
                        {getCatImageUrl(cat) && (
                          <Image
                            src={getCatImageUrl(cat)!}
                            alt={cat.header}
                            fill
                            className="object-contain transition-transform duration-300 group-hover:scale-[1.2]"
                            sizes="80px"
                          />
                        )}
                      </div>
                      <span className="block text-center text-base font-medium text-gray-900 pb-0 md:pb-1 line-clamp-2">
                        {cat.header}
                      </span>
                    </div>
                  </button>
                )
              )}

              {/* View All tile — only when 9+ categories */}
              {showViewAllTile && (
                <button
                  type="button"
                  onClick={handleViewAllClick}
                  onTouchStart={() => setActiveCardId("viewAll-desktop")}
                  onTouchEnd={() => setActiveCardId(null)}
                  className={[
                    "rounded-lg border border-pink-100",
                    "bg-[#FFE9E9] hover:bg-[#FFDCD9] active:bg-[#FFDCD9]",
                    "transition-colors duration-200",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500",
                    "lg:h-[100px]",
                    "group",
                  ].join(" ")}
                  style={{
                    height: "clamp(80px, 8vw, 100px)",
                    flexBasis: bottomRowFlexBasis,
                    flexGrow: 0,
                    flexShrink: 0,
                    WebkitTapHighlightColor: "transparent",
                  }}
                  aria-label="View all categories"
                >
                  <div className="flex h-full flex-col items-center justify-center">
                    <div className="relative overflow-hidden w-8 h-8 opacity-100">
                      <svg
                        width="32"
                        height="32"
                        viewBox="0 0 32 33"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                        className="transition-transform duration-300 group-hover:scale-[1.2]"
                      >
                        <path
                          d="M12 4.5H5.33333C4.59695 4.5 4 5.09695 4 5.83333V12.5C4 13.2364 4.59695 13.8333 5.33333 13.8333H12C12.7364 13.8333 13.3333 13.2364 13.3333 12.5V5.83333C13.3333 5.09695 12.7364 4.5 12 4.5Z"
                          stroke="#742822"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M26.666 4.5H19.9993C19.263 4.5 18.666 5.09695 18.666 5.83333V12.5C18.666 13.2364 19.263 13.8333 19.9993 13.8333H26.666C27.4024 13.8333 27.9993 13.2364 27.9993 12.5V5.83333C27.9993 5.09695 27.4024 4.5 26.666 4.5Z"
                          stroke="#742822"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M26.666 19.167H19.9993C19.263 19.167 18.666 19.7639 18.666 20.5003V27.167C18.666 27.9034 19.263 28.5003 19.9993 28.5003H26.666C27.4024 28.5003 27.9993 27.9034 27.9993 27.167V20.5003C27.9993 19.7639 27.4024 19.167 26.666 19.167Z"
                          stroke="#742822"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M12 19.167H5.33333C4.59695 19.167 4 19.7639 4 20.5003V27.167C4 27.9034 4.59695 28.5003 5.33333 28.5003H12C12.7364 28.5003 13.3333 27.9034 13.3333 27.167V20.5003C13.3333 19.7639 12.7364 19.167 12 19.167Z"
                          stroke="#742822"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <span className="block text-center text-base font-medium pb-0 md:pb-1 text-gray-900">
                      {t("store", "categoryGrid.viewAll")}
                    </span>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE LAYOUT - Two rows of 4 cards each */}
      <div className="md:hidden w-full px-5 py-4">
        <h2 className="text-xl font-semibold text-[#222] mb-4">
          {categoryTile.header || t("store", "categoryGrid.discoverWhatSuitsYou")}
        </h2>

        {/* First row - 4 cards */}
        <div className="flex justify-between mb-3">
          {mobileFirstRow.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col items-center"
              style={{
                width: "calc(25% - 0.5rem)",
                flexGrow: 0,
                flexShrink: 0,
              }}
            >
              <div
                onClick={() => handleCategoryClick(cat.imageLink)}
                onTouchStart={() => setActiveCardId(cat.id.toString())}
                onTouchEnd={() => setTimeout(() => setActiveCardId(null), 200)}
                className={`cursor-pointer bg-gray-50 hover:bg-[#FFDCD9] active:bg-[#FFDCD9] transition-all duration-200 p-2 w-full rounded-md group ${
                  activeCardId === cat.id.toString()
                    ? "bg-[#FFDCD9] shadow-md transform scale-[0.98]"
                    : ""
                }`}
                style={{
                  WebkitTapHighlightColor: "transparent",
                  WebkitTouchCallout: "none",
                  touchAction: "manipulation",
                }}
              >
                <div className="relative w-full aspect-square mx-auto overflow-hidden">
                  {getCatImageUrl(cat) && (
                    <Image
                      src={getCatImageUrl(cat)!}
                      alt={cat.header || "Category"}
                      fill
                      className="object-contain p-1 transition-transform duration-300 group-hover:scale-[1.2]"
                      sizes="56px"
                      priority={cat.id === mobileFirstRow[0]?.id}
                    />
                  )}
                </div>
              </div>
              <span
                className="block w-full text-center text-xs font-medium text-gray-900 mt-2 leading-tight line-clamp-2 min-h-8"
                title={cat.header}
              >
                {cat.header}
              </span>
            </div>
          ))}
        </div>

        {/* Second row - up to 4 cards, or 3 + View All when 9+ */}
        <div className="flex justify-between">
          {mobileSecondRow.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col items-center"
              style={{
                width: "calc(25% - 0.5rem)",
                flexGrow: 0,
                flexShrink: 0,
              }}
            >
              <div
                onClick={() => handleCategoryClick(cat.imageLink)}
                onTouchStart={() => setActiveCardId(cat.id.toString())}
                onTouchEnd={() => setTimeout(() => setActiveCardId(null), 200)}
                className={`cursor-pointer bg-gray-50 hover:bg-[#FFDCD9] active:bg-[#FFDCD9] transition-all duration-200 p-2 w-full rounded-md group ${
                  activeCardId === cat.id.toString()
                    ? "bg-[#FFDCD9] shadow-md transform scale-[0.98]"
                    : ""
                }`}
                style={{
                  WebkitTapHighlightColor: "transparent",
                  WebkitTouchCallout: "none",
                  touchAction: "manipulation",
                }}
              >
                <div className="relative w-full aspect-square mx-auto overflow-hidden">
                  {getCatImageUrl(cat) && (
                    <Image
                      src={getCatImageUrl(cat)!}
                      alt={cat.header || "Category"}
                      fill
                      className="object-contain p-1 transition-transform duration-300 group-hover:scale-[1.2]"
                      sizes="56px"
                      priority={false}
                    />
                  )}
                </div>
              </div>
              <span
                className="block w-full text-center text-xs font-medium text-gray-900 mt-2 leading-tight line-clamp-2 min-h-8"
                title={cat.header}
              >
                {cat.header}
              </span>
            </div>
          ))}

          {/* Mobile View All Button */}
          {showMobileViewAll && (
            <div
              className="flex flex-col items-center"
              style={{
                width: "calc(25% - 0.5rem)",
                flexGrow: 0,
                flexShrink: 0,
              }}
            >
              <div
                onClick={handleViewAllClick}
                onTouchStart={() => setActiveCardId("viewAll")}
                onTouchEnd={() => setActiveCardId(null)}
                className={`cursor-pointer bg-[#FFE9E9] rounded-md border border-pink-100 hover:bg-[#FFDCD9] active:bg-[#FFDCD9] transition-all duration-200 p-2 w-full group ${
                  activeCardId === "viewAll" ? "bg-[#FFDCD9] shadow-md transform scale-[0.98]" : ""
                }`}
                style={{
                  WebkitTapHighlightColor: "transparent",
                  WebkitTouchCallout: "none",
                  touchAction: "manipulation",
                }}
              >
                <div className="relative w-full aspect-square mx-auto overflow-hidden flex items-center justify-center">
                  <div className="w-8 h-8 opacity-100 flex items-center justify-center">
                    <svg
                      width="32"
                      height="32"
                      viewBox="0 0 32 33"
                      preserveAspectRatio="xMidYMid meet"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="transition-transform duration-300 group-hover:scale-[1.2]"
                    >
                      <path
                        d="M12 4.5H5.33333C4.59695 4.5 4 5.09695 4 5.83333V12.5C4 13.2364 4.59695 13.8333 5.33333 13.8333H12C12.7364 13.8333 13.3333 13.2364 13.3333 12.5V5.83333C13.3333 5.09695 12.7364 4.5 12 4.5Z"
                        stroke="#742822"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M26.666 4.5H19.9993C19.263 4.5 18.666 5.09695 18.666 5.83333V12.5C18.666 13.2364 19.263 13.8333 19.9993 13.8333H26.666C27.4024 13.8333 27.9993 13.2364 27.9993 12.5V5.83333C27.9993 5.09695 27.4024 4.5 26.666 4.5Z"
                        stroke="#742822"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M26.666 19.167H19.9993C19.263 19.167 18.666 19.7639 18.666 20.5003V27.167C18.666 27.9034 19.263 28.5003 19.9993 28.5003H26.666C27.4024 28.5003 27.9993 27.9034 27.9993 27.167V20.5003C27.9993 19.7639 27.4024 19.167 26.666 19.167Z"
                        stroke="#742822"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 19.167H5.33333C4.59695 19.167 4 19.7639 4 20.5003V27.167C4 27.9034 4.59695 28.5003 5.33333 28.5003H12C12.7364 28.5003 13.3333 27.9034 13.3333 27.167V20.5003C13.3333 19.7639 12.7364 19.167 12 19.167Z"
                        stroke="#742822"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
              <span className="block w-full text-center text-xs font-medium text-gray-900 mt-2 leading-tight line-clamp-2 min-h-8">
                {t("store", "categoryGrid.viewAll")}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
