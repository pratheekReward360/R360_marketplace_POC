"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ListFilter } from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { ProductType } from "@/common/cmsEntities/productEntities";

interface Category {
  slug: string;
  name: string;
}

interface SearchFiltersDrawerProps {
  productType: string;
  categorySlug: string;
  categories: Category[];
  onUpdate: (updates: { type?: string; category?: string }) => void;
}

export function SearchFiltersDrawer({
  productType,
  categorySlug,
  categories,
  onUpdate,
}: SearchFiltersDrawerProps) {
  const { t } = useContent();
  const [open, setOpen] = React.useState(false);

  const productTypeOptions = [
    { value: "", label: t("search", "filters.productType.all") },
    { value: ProductType.physical, label: t("search", "filters.productType.products") },
    { value: ProductType.digital_voucher, label: t("search", "filters.productType.vouchers") },
  ];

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
      <div className="flex flex-col divide-y divide-gray-300">
        {/* Product Type */}
        <div className="p-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            {t("search", "filters.productTypeLabel")}
          </h3>
          <div className="flex flex-col gap-2">
            {productTypeOptions.map((opt) => {
              const isSelected = (!productType && !opt.value) || productType === opt.value;
              return (
                <button
                  key={opt.value || "all"}
                  type="button"
                  onClick={() => {
                    onUpdate({ type: opt.value });
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center justify-between p-4 rounded-lg text-left transition-colors",
                    isSelected ? "bg-[#A11450]/10 text-[#A11450] font-medium" : "hover:bg-gray-50"
                  )}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <span className="flex items-center justify-center bg-[#A11450] rounded-full size-5">
                      <svg
                        className="size-3 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={3}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category - only when product type is physical */}
        {productType === ProductType.physical && categories.length > 0 && (
          <div className="p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">
              {t("search", "filters.category")}
            </h3>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdate({ category: "" });
                  setOpen(false);
                }}
                className={cn(
                  "flex items-center justify-between p-4 rounded-lg text-left transition-colors",
                  !categorySlug ? "bg-[#A11450]/10 text-[#A11450] font-medium" : "hover:bg-gray-50"
                )}
              >
                <span>{t("search", "filters.categoryAll")}</span>
                {!categorySlug && (
                  <span className="flex items-center justify-center bg-[#A11450] rounded-full size-5">
                    <svg
                      className="size-3 text-white"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={3}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </span>
                )}
              </button>
              {categories.map((c) => {
                const isSelected = categorySlug === c.slug;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => {
                      onUpdate({ category: c.slug });
                      setOpen(false);
                    }}
                    className={cn(
                      "flex items-center justify-between p-4 rounded-lg text-left transition-colors",
                      isSelected ? "bg-[#A11450]/10 text-[#A11450] font-medium" : "hover:bg-gray-50"
                    )}
                  >
                    <span>{c.name}</span>
                    {isSelected && (
                      <span className="flex items-center justify-center bg-[#A11450] rounded-full size-5">
                        <svg
                          className="size-3 text-white"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={3}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
