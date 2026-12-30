"use client";

import * as React from "react";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { RiSearchLine } from "@remixicon/react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { DsBreadcrumbs, DsLink, DsTypography } from "@am92/react-design-system";
import MobileSearchOverlay from "@/components/MobileSearchOverlay";

export interface BreadcrumbProps {
  items: { label: string; href?: string }[];
  className?: string;
  maxItems?: number;
  showSearch?: boolean;
  plainMobileBack?: boolean;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({
  items,
  className,
  maxItems = 5,
  showSearch = true,
  plainMobileBack = false,
}) => {
  const { t } = useContent();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const deduplicatedItems = React.useMemo(() => {
    const lastIdx = items.length - 1;
    return items.filter((item, idx) => {
      if (idx === 0 || idx === lastIdx) return true;
      const prevLabel = items[idx - 1]?.label?.toLowerCase().trim();
      const currLabel = item?.label?.toLowerCase().trim();
      return prevLabel !== currLabel;
    });
  }, [items]);

  const lastItem = deduplicatedItems.at(-2);
  const currentPageItem = deduplicatedItems.at(-1);
  const linkItems = deduplicatedItems.slice(0, -1);

  return (
    <>
      <div className="top-20 bg-white z-30 border-b border-gray-200 py-4 md:mb-4 w-full">
        {/* Desktop view */}
        <div className={cn("page-main-container !pb-0 !pt-0 md:!pt-0 hidden sm:block", className)}>
          <DsBreadcrumbs maxItems={maxItems} aria-label={t("common", "ui.breadcrumb.ariaLabel")}>
            {linkItems.map((item, idx) => {
              if (item.href) {
                return (
                  <DsLink
                    key={`${item.label}-${idx}`}
                    component={Link}
                    href={item.href}
                    sx={{ color: "#97144D" }}
                  >
                    <span style={{ color: "#97144D" }}>{item.label}</span>
                  </DsLink>
                );
              }
              return (
                <DsTypography
                  key={`${item.label}-${idx}`}
                  variant="bodyBoldSmall"
                  sx={{ color: "#97144D" }}
                >
                  <span style={{ color: "#97144D" }}>{item.label}</span>
                </DsTypography>
              );
            })}
            <DsTypography variant="bodyBoldSmall" sx={{ color: "#282828" }}>
              <span style={{ color: "#282828" }}>{currentPageItem?.label}</span>
            </DsTypography>
          </DsBreadcrumbs>
        </div>

        {/* Mobile view */}
        <nav
          className={cn(
            "page-main-container !pb-0 !pt-0 md:!pt-0 flex sm:hidden items-center gap-2",
            className
          )}
          aria-label={t("common", "ui.breadcrumb.ariaLabel")}
        >
          {lastItem?.href ? (
            <Link
              href={lastItem.href}
              className={cn(
                "flex items-center justify-center flex-shrink-0",
                plainMobileBack ? "w-6 h-6" : "w-9 h-9 rounded-full bg-[#F9F9F9]"
              )}
              aria-label={t("common", "ui.breadcrumb.goBack") || "Go back"}
            >
              <ChevronLeft size={20} className="text-[#282828]" />
            </Link>
          ) : (
            <button
              onClick={() => window.history.back()}
              className={cn(
                "flex items-center justify-center flex-shrink-0",
                plainMobileBack ? "w-6 h-6" : "w-9 h-9 rounded-full bg-[#F9F9F9]"
              )}
              aria-label={t("common", "ui.breadcrumb.goBack") || "Go back"}
            >
              <ChevronLeft size={20} className="text-[#282828]" />
            </button>
          )}

          <div className="flex-1 min-w-0">
            <span
              style={{
                color: "#282828",
                fontFamily: "Lato, sans-serif",
                fontWeight: 700,
                fontSize: "14px",
                lineHeight: "20px",
                letterSpacing: "0.24px",
              }}
              className="truncate block"
            >
              {currentPageItem?.label}
            </span>
          </div>

          {/* Search Icon */}
          {showSearch && (
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors duration-200"
              aria-label={t("common", "labels.searchPlaceholder")}
            >
              <RiSearchLine className="w-5 h-5 text-gray-600" />
            </button>
          )}
        </nav>
      </div>

      {/* Mobile Search Overlay */}
      {showSearch && (
        <MobileSearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      )}
    </>
  );
};
