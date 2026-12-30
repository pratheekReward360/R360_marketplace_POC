"use client";

import * as React from "react";
import { ReactElement, useState } from "react";
import { useProductFilters } from "@/app/store/[category]/useProductFilters";
import { AvailableProductFilters } from "@/common/cmsEntities/productEntities";
import { Minus, Plus } from "lucide-react";
import CheckboxRow from "@/components/ui/checkbox-row";
import { PriceRange } from "@/app/store/[category]/PriceRange";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { useAuthStore } from "@/app/(login)/authStore";
import { Info } from "lucide-react";

const FILTER_SHOW_COUNT = 5;

interface ProductFiltersProps {
  availableFilters?: AvailableProductFilters;
}

function ProductFilters({ availableFilters }: ProductFiltersProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);

  const {
    setFilters,
    clearFilters,
    selectedCategories,
    toggleSelectedCategory,
    selectedBrands,
    toggleSelectedBrand,
    priceRange,
    setPriceRange,
    filterSections,
    toggleFilterSection,
  } = useProductFilters();

  const handleCategoryChange = (category: string) => {
    toggleSelectedCategory(category);

    if (selectedCategories.has(category)) {
      const categories = Array.from(selectedCategories).filter((it) => it !== category);
      setFilters({ subCategorySlugs: categories });

      return;
    }

    const subCategories = Array.from(selectedCategories);
    subCategories.push(category);

    setFilters({ subCategorySlugs: subCategories });
  };

  const handleBrandChange = (brand: string) => {
    toggleSelectedBrand(brand);

    if (selectedBrands.has(brand)) {
      const brands = Array.from(selectedBrands).filter((it) => it !== brand);
      setFilters({ brandSlugs: brands });

      return;
    }

    const brands = Array.from(selectedBrands);
    brands.push(brand);

    setFilters({ brandSlugs: brands });
  };

  const subCategories = [...(availableFilters?.subCategories || [])].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  const brands = [...(availableFilters?.brands || [])].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  const ratio = activeCurrency === CurrencyType.Points ? 5 : 1;
  const minMaxPrices = availableFilters?.priceRange || { min: 100, max: 10000 };

  const scaledMin = Math.max(0, Math.floor(minMaxPrices.min * ratio * 0.9));
  const scaledMax = Math.ceil(minMaxPrices.max * ratio * 1.1);

  const { isLoggedIn } = useAuthStore();
  const { data: profileSummary } = useGetProfileSummary();

  const availablePoints =
    activeCurrency === CurrencyType.Points
      ? (profileSummary?.pointsInfo?.available ?? 0)
      : (profileSummary?.milesInfo?.available ?? 0);

  const showPointsCheckbox = isLoggedIn && availablePoints > 0;

  const handlePriceRangeChange = (scaledRange: [number, number]) => {
    setPriceRange(scaledRange);
    if (scaledRange) {
      const minMrp = Math.floor(scaledRange[0] / ratio);
      const maxMrp = Math.ceil(scaledRange[1] / ratio);
      setFilters({ minPrice: minMrp, maxPrice: maxMrp });
    }
  };

  const handlePointsFilterToggle = (checked: boolean) => {
    if (checked) {
      setFilters({ minPrice: minMaxPrices.min, maxPrice: Math.floor(availablePoints / ratio) });
      setPriceRange([minMaxPrices.min * ratio, availablePoints]);
    } else {
      setFilters({ minPrice: minMaxPrices.min, maxPrice: minMaxPrices.max });
      setPriceRange([minMaxPrices.min * ratio, minMaxPrices.max * ratio]);
    }
  };

  const isPointsFilterApplied = !!(
    priceRange &&
    priceRange[0] === minMaxPrices.min * ratio &&
    priceRange[1] === availablePoints
  );

  const hasActiveFilters =
    selectedCategories.size > 0 ||
    selectedBrands.size > 0 ||
    isPointsFilterApplied ||
    !!(priceRange && (priceRange[0] !== scaledMin || priceRange[1] !== scaledMax));

  return (
    <aside className="hidden md:block w-64 lg:w-72 xl:w-80 flex-shrink-0">
      <div className="sticky top-35 w-full overflow-y-auto overflow-x-hidden max-h-[calc(100vh-140px)]">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold">{t("category", "filters.title")}</h2>

          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className="disabled:text-neutral-400 disabled:border-neutral-200"
          >
            {t("category", "filters.clearAll")}
          </Button>
        </div>

        {/* Categories */}
        <FilterSection
          title={t("category", "filters.sections.categories")}
          isOpen={filterSections.categories}
          onToggle={() => toggleFilterSection("categories")}
        >
          <div className="space-y-4">
            {(showAllCategories ? subCategories : subCategories.slice(0, FILTER_SHOW_COUNT)).map(
              ({ slug, name }) => (
                <CheckboxRow
                  key={slug}
                  label={name}
                  checked={selectedCategories.has(slug)}
                  onChange={() => handleCategoryChange(slug)}
                />
              )
            )}
            {subCategories.length > FILTER_SHOW_COUNT && (
              <Button
                variant="link"
                className="ml-6.5"
                onClick={() => setShowAllCategories(!showAllCategories)}
              >
                {showAllCategories
                  ? t("category", "filters.showLess")
                  : t("category", "filters.showMore", {
                      count: subCategories.length - FILTER_SHOW_COUNT,
                    })}
              </Button>
            )}
          </div>
        </FilterSection>

        {/* Brands */}
        <FilterSection
          title={t("category", "filters.sections.brands")}
          isOpen={filterSections.brands}
          onToggle={() => toggleFilterSection("brands")}
        >
          <div className="space-y-4">
            {(showAllBrands ? brands : brands.slice(0, FILTER_SHOW_COUNT)).map(({ slug, name }) => (
              <CheckboxRow
                key={slug}
                label={name}
                checked={selectedBrands.has(slug)}
                onChange={() => handleBrandChange(slug)}
              />
            ))}
            {brands.length > FILTER_SHOW_COUNT && (
              <Button
                variant="link"
                className="ml-6.5"
                onClick={() => setShowAllBrands(!showAllBrands)}
              >
                {showAllBrands
                  ? t("category", "filters.showLess")
                  : t("category", "filters.showMore", { count: brands.length - FILTER_SHOW_COUNT })}
              </Button>
            )}
          </div>
        </FilterSection>

        <FilterSection
          title={t("category", "filters.sections.priceRange")}
          isOpen={true}
          hideToggle
        >
          <div className="px-2 space-y-6">
            <PriceRange
              key={`${priceRange?.[0]}-${priceRange?.[1]}`}
              max={scaledMax}
              min={scaledMin}
              value={priceRange}
              onChange={handlePriceRangeChange}
              currencyLabel={
                activeCurrency === CurrencyType.Points
                  ? t("category", "priceRange.points")
                  : t("category", "priceRange.miles")
              }
            />

            {showPointsCheckbox && (
              <div className="pt-2 border-t border-neutral-100">
                <div className="flex items-start gap-2">
                  <CheckboxRow
                    label={
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-neutral-900">
                          {activeCurrency === CurrencyType.Points
                            ? "Within my points"
                            : "Within my miles"}
                        </span>
                        <div className="group relative">
                          <Info size={14} className="text-neutral-400 cursor-help" />
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-neutral-900 text-white text-[14px] rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                            Show products that can be fully redeemed with your current{" "}
                            {activeCurrency.toLowerCase()} balance.
                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-neutral-900" />
                          </div>
                        </div>
                      </div>
                    }
                    checked={isPointsFilterApplied}
                    onChange={(checked) => handlePointsFilterToggle(checked)}
                  />
                </div>
              </div>
            )}
          </div>
        </FilterSection>
      </div>
    </aside>
  );
}

interface FilterSectionProps {
  title: string;
  children: React.ReactNode;
  isOpen: boolean;
  onToggle?: () => void;
  hideToggle?: boolean;
}

function FilterSection({
  title,
  children,
  isOpen,
  onToggle,
  hideToggle,
}: FilterSectionProps): ReactElement {
  return (
    <div className="py-4 border-b border-neutral-200">
      <div
        className={cn("flex items-center justify-between mb-7 cursor-pointer", !isOpen && "mb-0")}
        onClick={onToggle}
      >
        <h3 className="text-sm font-semibold uppercase tracking-wide">{title}</h3>
        {!hideToggle && onToggle && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle?.();
            }}
          >
            {isOpen ? (
              <Minus size={24} strokeWidth={2} className="text-black" />
            ) : (
              <Plus size={24} strokeWidth={2} className="text-black" />
            )}
          </button>
        )}
      </div>

      {isOpen && children}
    </div>
  );
}

export default ProductFilters;
