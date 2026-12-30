"use client";

import * as React from "react";
import { ReactElement, useState } from "react";
import { Button } from "@/components/ui/button";
import { ListFilter } from "lucide-react";
import { Drawer, DrawerFooter } from "@/components/ui/drawer";
import { AvailableProductFilters } from "@/common/cmsEntities/productEntities";
import CheckboxRow from "@/components/ui/checkbox-row";
import { cn } from "@/lib/utils";
import { PriceRange } from "@/app/store/[category]/PriceRange";
import { useProductFilters } from "@/app/store/[category]/useProductFilters";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { useAuthStore } from "@/app/(login)/authStore";
import { CurrencyType } from "@/apis/lms/entities";
import { Info } from "lucide-react";

interface FiltersDrawerProps {
  availableFilters?: AvailableProductFilters;
}

function FiltersDrawer({ availableFilters }: FiltersDrawerProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const { isLoggedIn } = useAuthStore();
  const { data: profileSummary } = useGetProfileSummary();

  const ratio = activeCurrency === CurrencyType.Points ? 5 : 1;
  const minMaxPrices = availableFilters?.priceRange || { min: 100, max: 10000 };

  const scaledMin = Math.max(0, Math.floor(minMaxPrices.min * ratio * 0.9));
  const scaledMax = Math.ceil(minMaxPrices.max * ratio * 1.1);

  const [open, setOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("categories");

  const {
    setFilters,
    clearFilters,
    selectedCategories,
    toggleSelectedCategory,
    selectedBrands,
    toggleSelectedBrand,
    priceRange,
    setPriceRange,
  } = useProductFilters();

  const availablePoints =
    activeCurrency === CurrencyType.Points
      ? (profileSummary?.pointsInfo?.available ?? 0)
      : (profileSummary?.milesInfo?.available ?? 0);

  const showPointsCheckbox = isLoggedIn && availablePoints > 0;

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

  const handlePointsFilterToggle = (checked: boolean) => {
    if (checked) {
      setPriceRange([minMaxPrices.min * ratio, availablePoints]);
    } else {
      setPriceRange([minMaxPrices.min * ratio, minMaxPrices.max * ratio]);
    }
  };

  const handleApplyFilters = () => {
    const minMrp = priceRange ? Math.floor(priceRange[0] / ratio) : undefined;
    const maxMrp = priceRange ? Math.ceil(priceRange[1] / ratio) : undefined;

    setFilters({
      subCategorySlugs: Array.from(selectedCategories),
      brandSlugs: Array.from(selectedBrands),
      minPrice: minMrp,
      maxPrice: maxMrp,
    });

    setOpen(false);
  };

  const handleClearFilters = () => {
    clearFilters();

    setOpen(false);
  };

  const subCategories = [...(availableFilters?.subCategories || [])].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  const brands = [...(availableFilters?.brands || [])].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      title={t("category", "filters.title")}
      trigger={
        <Button size="lg" variant="ghost" className="min-w-auto flex-1 rounded-none">
          <ListFilter size={18} />
          <span>{t("category", "filters.button")}</span>
        </Button>
      }
    >
      <div className="flex divide-x divide-gray-300 h-100">
        <div className="flex flex-col w-2/5">
          <TabItem
            label={t("category", "filters.tabs.categories")}
            isSelected={selectedTab === "categories"}
            onClick={() => setSelectedTab("categories")}
          />
          <TabItem
            label={t("category", "filters.tabs.brands")}
            isSelected={selectedTab === "brands"}
            onClick={() => setSelectedTab("brands")}
          />
          <TabItem
            label={t("category", "filters.tabs.priceRange")}
            isSelected={selectedTab === "price"}
            onClick={() => setSelectedTab("price")}
          />
        </div>

        <div className="flex flex-col divide-y divide-gray-300 grow overflow-y-auto overflow-x-hidden hide-scrollbar">
          {selectedTab === "categories" &&
            subCategories.map(({ slug, name }) => (
              <CheckboxRow
                key={slug}
                label={name}
                checked={selectedCategories.has(slug)}
                onChange={() => toggleSelectedCategory(slug)}
                className="p-5"
              />
            ))}

          {selectedTab === "brands" &&
            brands.map(({ slug, name }) => (
              <CheckboxRow
                key={slug}
                label={name}
                checked={selectedBrands.has(slug)}
                onChange={() => toggleSelectedBrand(slug)}
                className="p-5"
              />
            ))}

          {selectedTab === "price" && (
            <div className="p-5 space-y-8">
              <PriceRange
                key={`${priceRange?.[0]}-${priceRange?.[1]}`}
                max={scaledMax}
                min={scaledMin}
                value={priceRange}
                onChange={setPriceRange}
                currencyLabel={
                  activeCurrency === CurrencyType.Points
                    ? t("category", "priceRange.points")
                    : t("category", "priceRange.miles")
                }
              />

              {showPointsCheckbox && (
                <div className="pt-4 border-t border-neutral-100">
                  <CheckboxRow
                    label={
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-neutral-900">
                          {activeCurrency === CurrencyType.Points
                            ? "Within my points"
                            : "Within my miles"}
                        </span>
                        <div className="group relative">
                          <Info size={14} className="text-neutral-400" />
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-40 p-2 bg-neutral-900 text-white text-[14px] rounded shadow-lg opacity-0 group-active:opacity-100 transition-opacity pointer-events-none z-50">
                            Show products that can be fully redeemed with your current{" "}
                            {activeCurrency.toLowerCase()} balance.
                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-neutral-900" />
                          </div>
                        </div>
                      </div>
                    }
                    checked={isPointsFilterApplied}
                    onChange={handlePointsFilterToggle}
                    className="flex-row-reverse justify-between w-full"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <DrawerFooter className="flex-row gap-5 border-t border-gray-300">
        <Button
          variant="outline"
          className="flex-1 disabled:text-neutral-400 disabled:border-neutral-200"
          onClick={handleClearFilters}
          disabled={!hasActiveFilters}
        >
          {t("category", "filters.clearAll")}
        </Button>

        <Button className="flex-1" onClick={handleApplyFilters}>
          {t("category", "filters.apply")}
        </Button>
      </DrawerFooter>
    </Drawer>
  );
}

interface TabItemProps {
  label: string;
  isSelected: boolean;
  onClick: () => void;
}

function TabItem({ label, isSelected, onClick }: TabItemProps): ReactElement {
  return (
    <div className="flex cursor-pointer border-b border-gray-300" onClick={onClick}>
      <div
        className={cn(
          "p-5 grow font-semibold text-sm transition-colors duration-300",
          isSelected && "bg-primary/5"
        )}
      >
        {label}
      </div>
      <div
        className={cn(
          "w-2 transition-colors duration-300 bg-transparent",
          isSelected && "bg-primary"
        )}
      />
    </div>
  );
}

export default FiltersDrawer;
