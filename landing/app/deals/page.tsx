"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { useRouter } from "next/navigation";
import { useGetExclusiveDeals } from "@/apis/cms/cmsApis";
import { DealBrand } from "@/common/cmsEntities/dealEntities";
import { DsSkeleton } from "@am92/react-design-system";
import { useContent } from "@/Provider/ContentProvider";
import { trackDealClicked, trackDealsViewed } from "@/lib/analytics/events";
import { hasDealRedirectUrl, getDealRedirectUrl } from "@/lib/deals";
import { RiArrowRightSLine } from "@remixicon/react";
import { properPath } from "@/lib/pathUtils";

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

type DealTab = "earn" | "redeem";
type SortOrder = "az" | "za";

interface DealsTabsProps {
  activeTab: DealTab;
  onChange: (tab: DealTab) => void;
  redeemCount: number;
  earnCount: number;
}

const DealsTabs: React.FC<DealsTabsProps> = ({ activeTab, onChange, redeemCount, earnCount }) => {
  if (redeemCount === 0 || earnCount === 0) {
    return null;
  }

  return (
    <div className="flex flex-row gap-2">
      {redeemCount > 0 && (
        <button
          type="button"
          onClick={() => onChange("redeem")}
          className={`py-2 px-5 text-base font-normal rounded-3xl border transition-colors ${
            activeTab === "redeem"
              ? "bg-[#ed1164] text-white border-[#ed1164]"
              : "bg-white text-[#333333] border-gray-300 hover:bg-gray-50"
          }`}
        >
          Redeem
        </button>
      )}
      {earnCount > 0 && (
        <button
          type="button"
          onClick={() => onChange("earn")}
          className={`py-2 px-5 text-base font-normal rounded-3xl border transition-colors ${
            activeTab === "earn"
              ? "bg-[#ed1164] text-white border-[#ed1164]"
              : "bg-white text-[#333333] border-gray-300 hover:bg-gray-50"
          }`}
        >
          Earn
        </button>
      )}
    </div>
  );
};

interface DealsSortProps {
  sortOrder: SortOrder;
  onChange: (order: SortOrder) => void;
}

const sortOptions = [
  { label: "A-Z", value: "az" as SortOrder },
  { label: "Z-A", value: "za" as SortOrder },
];

const DealsSort: React.FC<DealsSortProps & { sortByLabel: string }> = ({
  sortOrder,
  onChange,
  sortByLabel,
}) => {
  return (
    <div className="min-w-[140px] flex justify-end">
      <div className="[&_span]:!text-[#777777] [&_span]:!font-normal">
        <DropdownMenu
          value={sortOrder}
          menuItems={sortOptions}
          triggerPrefix={sortByLabel}
          showCheckbox={false}
          classNames={{
            menuItem: "font-normal",
          }}
          onChange={(value) => onChange((value || "az") as SortOrder)}
        />
      </div>
    </div>
  );
};

interface DealsGridProps {
  brands: DealBrand[];
  onSelect: (brand: DealBrand) => void;
}

const DealsGrid: React.FC<DealsGridProps> = ({ brands, onSelect }) => {
  const { t } = useContent();
  if (brands.length === 0) {
    return (
      <div className="py-12 text-center text-sm md:text-base text-gray-500">
        {t("deals", "noDeals")}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 lg:gap-6">
      {brands.map((brand) => (
        <DealCard key={brand.id} brand={brand} onSelect={onSelect} />
      ))}
    </div>
  );
};

interface DealCardProps {
  brand: DealBrand;
  onSelect: (brand: DealBrand) => void;
}

const DealCard: React.FC<DealCardProps> = ({ brand, onSelect }) => {
  const isNavigable = hasDealRedirectUrl(brand);

  return (
    <div
      onClick={isNavigable ? () => onSelect(brand) : undefined}
      className={`group flex flex-col min-w-0 ${isNavigable ? "cursor-pointer" : "cursor-default"}`}
    >
      {/* Complete Card with integrated name section */}
      <div
        className={`border border-[#F1F1F1] rounded-[8px] overflow-hidden bg-white transition-shadow duration-200 ${
          isNavigable ? "hover:shadow-md" : ""
        }`}
      >
        {/* Logo area with fixed height */}
        <div className="w-full aspect-square flex items-center justify-center bg-white relative">
          <div
            className={`w-3/4 h-3/4 flex items-center justify-center relative ${
              isNavigable
                ? "transition-transform duration-300 ease-in-out group-hover:scale-105"
                : ""
            }`}
          >
            <img
              src={brand.logo}
              alt={brand.name}
              className={`w-full h-full object-contain mix-blend-multiply ${
                isNavigable
                  ? "transition-transform duration-300 ease-in-out group-hover:scale-105"
                  : ""
              }`}
              style={{ mixBlendMode: "multiply" }}
            />
          </div>
        </div>

        {/* Brand name with clear light purple background */}
        <div className="bg-[#F4EBF9] px-3 py-2 border-t-0">
          <p
            className="text-sm md:text-base font-medium text-[#333333] text-start truncate"
            title={brand.name}
          >
            {brand.name}
          </p>
        </div>
      </div>
    </div>
  );
};

const DealsPage = () => {
  const { t, content } = useContent();
  const router = useRouter();
  const { data: exclusiveDealsData, isLoading } = useGetExclusiveDeals();

  const [activeTab, setActiveTab] = useState<DealTab>("redeem");
  const [sortOrder, setSortOrder] = useState<SortOrder>("az");

  const handleDealSelect = (deal: DealBrand) => {
    const redirectUrl = getDealRedirectUrl(deal);
    if (!redirectUrl || !deal.id) return;

    trackDealClicked({
      deal_id: String(deal.id),
      deal_name: deal.name,
      tab: deal.tab,
      source: "deals_grid",
    });
    router.push(`/deals/${encodeURIComponent(deal.id)}`);
  };

  // Transform exclusive deals data to DealBrand format
  const allBrands = useMemo(() => {
    const redeem = (exclusiveDealsData?.redeem || []).map((item) => ({
      id: String(item.id),
      name: item.name,
      description: item.name, // Use name as description fallback
      logo: item.image,
      redirectUrl: item.redirectUrl,
      tab: "redeem" as const,
    }));

    const earn = (exclusiveDealsData?.earn || []).map((item) => ({
      id: String(item.id),
      name: item.name,
      description: item.name, // Use name as description fallback
      logo: item.image,
      redirectUrl: item.redirectUrl,
      tab: "earn" as const,
    }));

    return [...redeem, ...earn];
  }, [exclusiveDealsData]);

  // Calculate counts for each category
  const redeemCount = useMemo(() => {
    return (exclusiveDealsData?.redeem || []).length;
  }, [exclusiveDealsData]);

  const earnCount = useMemo(() => {
    return (exclusiveDealsData?.earn || []).length;
  }, [exclusiveDealsData]);

  useEffect(() => {
    trackDealsViewed({
      active_tab: activeTab,
      sort_order: sortOrder,
      redeem_count: redeemCount,
      earn_count: earnCount,
    });
  }, [activeTab, sortOrder, redeemCount, earnCount]);

  // Auto-switch to a tab that has products if the current tab has none
  React.useEffect(() => {
    if (activeTab === "redeem" && redeemCount === 0 && earnCount > 0) {
      setActiveTab("earn");
    } else if (activeTab === "earn" && earnCount === 0 && redeemCount > 0) {
      setActiveTab("redeem");
    }
  }, [activeTab, redeemCount, earnCount]);

  const brands = useMemo(() => {
    const filtered = allBrands.filter((b) => b.tab === activeTab);

    const sorted = [...filtered].sort((a, b) => {
      const aName = a.name?.toLowerCase();
      const bName = b.name?.toLowerCase();

      if (sortOrder === "az") {
        return aName.localeCompare(bName);
      }
      return bName.localeCompare(aName);
    });

    return sorted;
  }, [allBrands, activeTab, sortOrder]);

  const descriptionText =
    activeTab === "redeem" ? t("deals", "descriptions.redeem") : t("deals", "descriptions.earn");

  const dealsHyperLink = useMemo(() => {
    const link = content.deals?.HyperLink;
    const text = link?.text?.trim();
    const redirectionLink = link?.redirectionLink?.trim();
    if (!text || !redirectionLink) {
      return null;
    }
    return { text, redirectionLink };
  }, [content.deals]);

  const hyperLinkClassName =
    "inline-flex items-center gap-0.5 text-[#97144D] text-sm md:text-base font-medium hover:underline shrink-0";

  return (
    <div className="min-h-screen bg-white">
      <Breadcrumb
        items={[
          { label: t("deals", "breadcrumb.home"), href: "/" },
          { label: t("deals", "breadcrumb.deals") },
        ]}
      />

      <main className="max-w-[1200px] mx-auto px-4 py-10 md:px-0">
        {/* Header + controls */}
        <section className="flex flex-col">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-8">
            <div className="space-y-4">
              <h1 className="text-3xl font-bold text-[#333333]">{t("deals", "title")}</h1>

              <div className="space-y-4">
                <DealsTabs
                  activeTab={activeTab}
                  onChange={setActiveTab}
                  redeemCount={redeemCount}
                  earnCount={earnCount}
                />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <p className="text-base font-normal text-[#333333]">{descriptionText}</p>
                  {dealsHyperLink ? (
                    isExternalUrl(dealsHyperLink.redirectionLink) ? (
                      <a
                        href={dealsHyperLink.redirectionLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={hyperLinkClassName}
                      >
                        {dealsHyperLink.text}
                        <RiArrowRightSLine className="h-4 w-4" aria-hidden />
                      </a>
                    ) : (
                      <Link
                        href={properPath(dealsHyperLink.redirectionLink)}
                        prefetch={false}
                        className={hyperLinkClassName}
                      >
                        {dealsHyperLink.text}
                        <RiArrowRightSLine className="h-4 w-4" aria-hidden />
                      </Link>
                    )
                  ) : null}
                </div>
              </div>
            </div>

            {/* Sort control (aligns right on desktop, stacks on mobile) */}
            <div className="flex md:items-end md:justify-end">
              <DealsSort
                sortOrder={sortOrder}
                onChange={setSortOrder}
                sortByLabel={t("deals", "sortBy")}
              />
            </div>
          </div>

          {/* Deals grid */}
          {isLoading || !exclusiveDealsData ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 lg:gap-6">
              {Array.from({ length: 10 }).map((_, index) => (
                <DsSkeleton
                  key={index}
                  variant="rectangular"
                  animation="wave"
                  sx={{
                    width: "100%",
                    aspectRatio: "1/1",
                    borderRadius: "8px",
                  }}
                />
              ))}
            </div>
          ) : (
            <DealsGrid brands={brands} onSelect={handleDealSelect} />
          )}
        </section>
      </main>
    </div>
  );
};

export default DealsPage;
