"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import PointsSummary from "@/app/points-summary/PointsSummary";
import RecentTransactions from "@/app/points-summary/RecentTransactions";
import PointsSummaryChart from "@/app/points-summary/PointsSummaryChart";
import { useContent } from "@/Provider/ContentProvider";
import {
  useGetPointsSummary,
  useInfiniteTransactions,
  type TransactionTypeFilter,
} from "@/apis/lms/transactionApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import type { LmsTransaction } from "@/apis/lms/entities";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "@/components/ImageWithFallback";
import { DsSkeleton } from "@am92/react-design-system";
import { properPath } from "@/lib/pathUtils";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";

const VALID_FILTERS: TransactionTypeFilter[] = ["all", "earned", "redeemed"];

const TRANSACTION_PARAM = "transaction";

function parseFilterFromUrl(searchParams: URLSearchParams): TransactionTypeFilter {
  const value = searchParams.get(TRANSACTION_PARAM);
  if (value && VALID_FILTERS.includes(value as TransactionTypeFilter)) {
    return value as TransactionTypeFilter;
  }
  return "all";
}

function buildPointsSummaryUrl(pathname: string, filter: TransactionTypeFilter): string {
  const params = new URLSearchParams();
  if (filter !== "all") {
    params.set(TRANSACTION_PARAM, filter);
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function isTransactionRedeemed(t: LmsTransaction): boolean {
  if (t.transactionType === 1) return true;
  if ((t.pointsDebited ?? 0) > 0) return true;
  return false;
}

function filterTransactionsByType(
  list: LmsTransaction[],
  filter: TransactionTypeFilter
): LmsTransaction[] {
  if (filter === "all") return list;
  return list.filter((t) => {
    const isRedeemed = isTransactionRedeemed(t);
    return filter === "redeemed" ? isRedeemed : !isRedeemed;
  });
}

const PointsSummaryPage = () => {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const filterFromUrl = parseFilterFromUrl(searchParams);
  const [transactionFilter, setTransactionFilter] = useState<TransactionTypeFilter>(filterFromUrl);
  const prevCurrencyRef = useRef(activeCurrency);

  const perPage = 25;

  const {
    data: infiniteData,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteTransactions({
    currencyType: activeCurrency,
    perPage,
  });

  const { data: pointsSummaryData, isFetching: isPointsSummaryFetching } = useGetPointsSummary({
    currencyType: activeCurrency,
  });

  useEffect(() => {
    setTransactionFilter(filterFromUrl);
  }, [filterFromUrl]);

  useEffect(() => {
    if (prevCurrencyRef.current !== activeCurrency) {
      prevCurrencyRef.current = activeCurrency;
    }
  }, [activeCurrency]);

  const handleTransactionFilterChange = useCallback(
    (filter: TransactionTypeFilter) => {
      setTransactionFilter(filter);
      router.replace(buildPointsSummaryUrl(pathname, filter), { scroll: false });
    },
    [router, pathname]
  );

  const rawTransactions = infiniteData?.pages.flatMap((p) => p.values) ?? [];

  const transactions = filterTransactionsByType(rawTransactions, transactionFilter);
  const hasMore = !!hasNextPage;
  const isLoadingMore = isFetchingNextPage;

  const loadMore = useCallback(() => {
    if (!isFetchingNextPage && hasNextPage) {
      fetchNextPage();
    }
  }, [isFetchingNextPage, hasNextPage, fetchNextPage]);

  const MIN_FILTERED_COUNT = 20;

  useEffect(() => {
    if (transactionFilter === "all") return;
    if (transactions.length >= MIN_FILTERED_COUNT) return;
    if (!hasNextPage || isFetchingNextPage) return;

    fetchNextPage();
  }, [transactionFilter, transactions.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const breadcrumbItems = [
    { label: t("points-summary", "breadcrumb.home"), href: "/" },
    { label: t("points-summary", "breadcrumb.pointsSummary") },
  ];

  const hasTransactions = rawTransactions.length > 0;

  const isInitialLoading = isFetching && !infiniteData?.pages?.length;

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] md:bg-white">
        <Breadcrumb items={breadcrumbItems} showSearch={false} plainMobileBack />
        {/* Mobile layout: stacked white cards matching actual mobile sections */}
        <main className="md:hidden">
          {/* Section 1: Balance card */}
          <section className="bg-white px-5 pt-6 pb-6 mb-2">
            <div className="flex justify-center mb-3">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: 120, height: 24, borderRadius: 1 }}
              />
            </div>
            <div className="flex justify-center gap-2 mb-3">
              <DsSkeleton variant="circular" animation="wave" sx={{ width: 32, height: 32 }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: 100, height: 40 }} />
            </div>
          </section>
          {/* Section 2: Chart card */}
          <section className="bg-white px-5 pt-6 pb-6 mb-2">
            <DsSkeleton variant="text" animation="wave" sx={{ width: "70%", height: 24, mb: 2 }} />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{ width: "100%", height: 200, borderRadius: 2 }}
            />
          </section>
          {/* Section 3: Transactions card */}
          <section className="bg-white px-5 pt-6 pb-6">
            <div className="flex items-center justify-between mb-4">
              <DsSkeleton variant="text" animation="wave" sx={{ width: 160, height: 24 }} />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: 64, height: 32, borderRadius: 1 }}
              />
            </div>
            <div className="divide-y divide-neutral-200">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="py-4 flex gap-3">
                  <DsSkeleton
                    variant="circular"
                    animation="wave"
                    sx={{ width: 40, height: 40, flexShrink: 0 }}
                  />
                  <div className="flex-1 space-y-2 min-w-0">
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "70%", height: 16 }} />
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "45%", height: 14 }} />
                  </div>
                  <DsSkeleton
                    variant="text"
                    animation="wave"
                    sx={{ width: 72, height: 20, flexShrink: 0 }}
                  />
                </div>
              ))}
            </div>
          </section>
        </main>
        {/* Desktop layout: grid (balance+transactions left | chart right) */}
        <main className="hidden md:block page-main-container max-w-6xl">
          <section className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-8">
            <div className="order-2 lg:order-1 flex flex-col gap-8">
              {/* Balance skeleton */}
              <div>
                <div className="flex justify-center mb-3">
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{ width: 140, height: 28, borderRadius: 1 }}
                  />
                </div>
                <div className="flex justify-center gap-2 mb-3">
                  <DsSkeleton variant="circular" animation="wave" sx={{ width: 32, height: 32 }} />
                  <DsSkeleton variant="text" animation="wave" sx={{ width: 120, height: 40 }} />
                </div>
              </div>
              {/* Transactions skeleton */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <DsSkeleton variant="text" animation="wave" sx={{ width: 200, height: 24 }} />
                  <DsSkeleton
                    variant="rectangular"
                    animation="wave"
                    sx={{ width: 72, height: 36, borderRadius: 1 }}
                  />
                </div>
                <div className="divide-y divide-neutral-200">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <div key={index} className="py-5 flex gap-3">
                      <DsSkeleton
                        variant="circular"
                        animation="wave"
                        sx={{ width: 40, height: 40, flexShrink: 0 }}
                      />
                      <div className="flex-1 space-y-2 min-w-0">
                        <DsSkeleton
                          variant="text"
                          animation="wave"
                          sx={{ width: "65%", height: 16 }}
                        />
                        <DsSkeleton
                          variant="text"
                          animation="wave"
                          sx={{ width: "40%", height: 14 }}
                        />
                      </div>
                      <DsSkeleton
                        variant="text"
                        animation="wave"
                        sx={{ width: 80, height: 20, flexShrink: 0 }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <div className="rounded-2xl border border-[#F2E6ED] bg-white p-6 shadow-sm">
                <DsSkeleton
                  variant="text"
                  animation="wave"
                  sx={{ width: "70%", height: 24, mb: 2 }}
                />
                <DsSkeleton
                  variant="rectangular"
                  animation="wave"
                  sx={{ width: "100%", height: 260, borderRadius: 2 }}
                />
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5] md:bg-white">
      <Breadcrumb items={breadcrumbItems} showSearch={false} plainMobileBack />

      {hasTransactions ? (
        <>
          {/* ===== MOBILE LAYOUT (below md) ===== */}
          <main className="md:hidden">
            {/* Section 1: Balance — white card */}
            <section className="bg-white px-4 pt-5 pb-5 mb-2">
              <PointsSummary />
            </section>

            {/* Section 2: Chart — white card */}
            <section className="bg-white px-4 pt-5 pb-5 mb-2">
              <PointsSummaryChart
                data={pointsSummaryData?.values}
                isLoading={isPointsSummaryFetching}
              />
            </section>

            {/* Section 3: Transactions — white card */}
            <section className="bg-white px-4 pt-5 pb-6">
              <RecentTransactions
                transactions={transactions}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={loadMore}
                isFetching={isFetching && !infiniteData?.pages?.length}
                transactionFilter={transactionFilter}
                onTransactionFilterChange={handleTransactionFilterChange}
              />
            </section>
          </main>

          {/* ===== DESKTOP LAYOUT (md and above) ===== */}
          <main className="hidden md:block page-main-container max-w-6xl">
            <section className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-8 items-start">
              {/* Left: Balance + Transactions */}
              <div className="order-2 lg:order-1 flex flex-col gap-8">
                <PointsSummary />
                <RecentTransactions
                  transactions={transactions}
                  hasMore={hasMore}
                  isLoadingMore={isLoadingMore}
                  onLoadMore={loadMore}
                  isFetching={isFetching && !infiniteData?.pages?.length}
                  transactionFilter={transactionFilter}
                  onTransactionFilterChange={handleTransactionFilterChange}
                />
              </div>

              {/* Right: Chart at top */}
              <div className="order-1 lg:order-2 w-full">
                <PointsSummaryChart
                  data={pointsSummaryData?.values}
                  isLoading={isPointsSummaryFetching}
                />
              </div>
            </section>
          </main>
        </>
      ) : (
        <main className="page-main-container max-w-3xl">
          <PointsSummary />

          {/* Empty State */}
          <div className="flex flex-col items-center justify-center py-8 md:py-12 lg:py-16 min-h-[50vh]">
            <div className="relative mb-6 md:mb-8 flex items-center justify-center w-full max-w-sm md:max-w-md px-4">
              <div className="relative w-full aspect-square max-w-[300px] md:max-w-[400px] flex items-center justify-center">
                <Image
                  src={properPath("/assets/points-summary-empty.png")}
                  alt={t("points-summary", "emptyState.imageAlt")}
                  width={400}
                  height={400}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>
            </div>

            <h2 className="text-xl md:text-2xl lg:text-3xl font-bold text-[#404040] mb-3 md:mb-4 text-center px-4">
              {t("points-summary", "emptyState.title") || "No transactions yet"}
            </h2>

            <p className="text-sm md:text-base text-[#404040] mb-6 md:mb-8 text-center max-w-lg px-4 leading-relaxed">
              {t("points-summary", "emptyState.description") ||
                "Your points will appear here once you make eligible spends using your card."}
            </p>

            <Link href="/store">
              <Button className="bg-[#A11450] text-white hover:bg-[#8B1142] px-6 md:px-8 py-3 md:py-3.5 text-sm md:text-base font-medium rounded-md transition-colors duration-200 shadow-sm hover:shadow-md">
                {t("points-summary", "emptyState.exploreStore") || "Explore store"}
              </Button>
            </Link>
          </div>
        </main>
      )}

      <ScrollToTopButton />
    </div>
  );
};

export default PointsSummaryPage;
