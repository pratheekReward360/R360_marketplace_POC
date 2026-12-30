"use client";

import * as React from "react";
import { ReactElement, useState } from "react";
import { Button } from "@/components/ui/button";
import { ListFilter } from "lucide-react";
import { Drawer, DrawerFooter } from "@/components/ui/drawer";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { SortBy } from "@/common/cmsEntities/productEntities";
import { useContent } from "@/Provider/ContentProvider";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { CurrencyType } from "@/apis/lms/entities";
import { getCurrencyIconPath } from "@/lib/currencyIcons";

interface VoucherFiltersDrawerProps {
  redeemAt?: string;
  sortBy?: string | SortBy;
  selectedPointsRange?: string;
  onRedeemAtChange: (value?: string) => void;
  onSortByChange: (value?: string | SortBy) => void;
  onPointsRangeSelect: (value: string) => void;
  onApplyFilters: () => void;
  onClearFilters: () => void;
}

function VoucherFiltersDrawer({
  redeemAt,
  sortBy,
  selectedPointsRange,
  onRedeemAtChange,
  onSortByChange,
  onPointsRangeSelect,
  onApplyFilters,
  onClearFilters,
}: VoucherFiltersDrawerProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const [open, setOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("redeem");

  const isPointsCurrency = activeCurrency === CurrencyType.Points;
  const iconSrc = getCurrencyIconPath(activeCurrency);
  const iconAlt = isPointsCurrency ? "Points" : "Miles";

  const redeemAtOptions = [
    { label: t("voucher-redemption", "voucherFilters.both"), value: "both" },
    { label: t("voucher-redemption", "voucherFilters.inStore"), value: "in-store" },
    { label: t("voucher-redemption", "voucherFilters.online"), value: "online" },
  ];

  const pointsRangeOptions = [
    { value: "under-5000", min: 0, max: 5000, isUnder: true as const },
    { value: "5000-10000", min: 5000, max: 10000 },
    { value: "10000-50000", min: 10000, max: 50000 },
    { value: "50000-100000", min: 50000, max: 100000 },
    { value: "above-100000", min: 100000, max: 100000, isAbove: true as const },
  ];

  const handleApplyFilters = () => {
    onApplyFilters();
    setOpen(false);
  };

  const handleClearFilters = () => {
    onClearFilters();
    setOpen(false);
  };

  const hasActiveFilters = Boolean(redeemAt || selectedPointsRange);

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      title={t("voucher-redemption", "voucherFilters.title")}
      trigger={
        <Button size="lg" variant="ghost" className="min-w-auto flex-1 rounded-none">
          <ListFilter size={18} />
          <span>{t("voucher-redemption", "voucherFilters.button")}</span>
        </Button>
      }
    >
      <div className="flex divide-x divide-gray-300 h-100">
        <div className="flex flex-col w-2/5">
          <TabItem
            label={t("voucher-redemption", "voucherFilters.redeemAt")}
            isSelected={selectedTab === "redeem"}
            onClick={() => setSelectedTab("redeem")}
          />
          <TabItem
            label={t("voucher-redemption", "voucherFilters.pointsRange")}
            isSelected={selectedTab === "points"}
            onClick={() => setSelectedTab("points")}
          />
        </div>

        <div className="flex flex-col grow overflow-auto hide-scrollbar">
          {selectedTab === "redeem" && (
            <RadioGroup
              value={redeemAt}
              onValueChange={(val) => onRedeemAtChange(val)}
              className="gap-0"
            >
              {redeemAtOptions.map((option) => (
                <label
                  key={option.value}
                  htmlFor={`mobile-redeem-${option.value}`}
                  className="flex items-center gap-3 p-5 cursor-pointer"
                  onClick={(e) => {
                    if (redeemAt === option.value) {
                      e.preventDefault();
                      onRedeemAtChange(undefined);
                    }
                  }}
                >
                  <RadioGroupItem value={option.value} id={`mobile-redeem-${option.value}`} />
                  <span className="text-sm font-medium text-gray-900">{option.label}</span>
                </label>
              ))}
            </RadioGroup>
          )}

          {selectedTab === "points" && (
            <RadioGroup
              value={selectedPointsRange}
              onValueChange={onPointsRangeSelect}
              className="gap-0"
            >
              {pointsRangeOptions.map((option) => (
                <label
                  key={option.value}
                  htmlFor={`mobile-range-${option.value}`}
                  className="flex items-center gap-2 p-3 cursor-pointer"
                  onClick={(e) => {
                    if (selectedPointsRange === option.value) {
                      e.preventDefault();
                      onPointsRangeSelect("");
                    }
                  }}
                >
                  <RadioGroupItem value={option.value} id={`mobile-range-${option.value}`} />
                  <span className="text-sm font-medium text-gray-900 flex items-center gap-1">
                    {"isUnder" in option && option.isUnder ? (
                      <>
                        Under <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
                        {(option.max + 1).toLocaleString("en-IN")}
                      </>
                    ) : "isAbove" in option && option.isAbove ? (
                      <>
                        Above <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
                        {option.min.toLocaleString("en-IN")}
                      </>
                    ) : (
                      <>
                        <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
                        {option.min.toLocaleString("en-IN")}
                        {" - "}
                        <img src={iconSrc} alt={iconAlt} className="w-4 h-4 inline-block" />
                        {option.max.toLocaleString("en-IN")}
                      </>
                    )}
                  </span>
                </label>
              ))}
            </RadioGroup>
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
          {t("voucher-redemption", "voucherFilters.clearAll")}
        </Button>

        <Button className="flex-1" onClick={handleApplyFilters}>
          {t("voucher-redemption", "voucherFilters.apply")}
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

export default VoucherFiltersDrawer;
