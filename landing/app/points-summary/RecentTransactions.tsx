"use client";

import { ReactElement, useCallback, useEffect, useRef, useState } from "react";
import { MoveDownLeft, MoveUpRight, ShoppingBag, ChevronDown, Loader2 } from "lucide-react";
import { RiDownloadLine } from "@remixicon/react";
import { formatDateHumanized, formatTransactionDateShort } from "@/lib/dateUtils";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { cn, formatPaiseAmount, formatPoints } from "@/lib/utils";
import { LmsTransaction } from "@/apis/lms/entities";
import { DsSkeleton } from "@am92/react-design-system";
import Image from "@/components/ImageWithFallback";
import { useContent } from "@/Provider/ContentProvider";
import { properPath } from "@/lib/pathUtils";
import { downloadFromUrl } from "@/lib/downloadFile";
import {
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import type { TransactionTypeFilter } from "@/apis/lms/transactionApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { getCurrencyCodeFromNumeric } from "@/lib/currencyCodes";

interface RecentTransactionsProps {
  transactions: LmsTransaction[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  isFetching?: boolean;
  transactionFilter?: TransactionTypeFilter;
  onTransactionFilterChange?: (filter: TransactionTypeFilter) => void;
}

const FILTER_OPTIONS: { value: TransactionTypeFilter; labelKey: string }[] = [
  { value: "all", labelKey: "filterAll" },
  { value: "earned", labelKey: "filterEarned" },
  { value: "redeemed", labelKey: "filterRedeemed" },
];

function RecentTransactions({
  transactions,
  hasMore,
  isLoadingMore,
  onLoadMore,
  isFetching = false,
  transactionFilter = "all",
  onTransactionFilterChange,
}: RecentTransactionsProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const showDownloadOnMobile = t("common", "showDownloadOnMobile") === "true";
  const sentinelRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = useCallback(async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await downloadFromUrl(
        properPath(`/api/lms/transactions/${activeCurrency}/download`),
        `transactions-${activeCurrency}.csv`
      );
    } finally {
      setIsDownloading(false);
    }
  }, [activeCurrency]);

  // IntersectionObserver for infinite scroll - use scroll container as root when available
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const scrollRoot = scrollContainerRef.current ?? null;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !isLoadingMore) {
          onLoadMore();
        }
      },
      {
        root: scrollRoot,
        rootMargin: "150px",
        threshold: 0,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, onLoadMore]);

  if (isFetching) {
    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <DsSkeleton variant="text" animation="wave" sx={{ width: 180, height: 24 }} />
          <DsSkeleton
            variant="rectangular"
            animation="wave"
            sx={{ width: 64, height: 36, borderRadius: 1 }}
          />
        </div>
        <div className="divide-y divide-neutral-200">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="py-4 flex gap-3">
              <DsSkeleton
                variant="circular"
                animation="wave"
                sx={{
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                }}
              />
              <div className="flex-1 min-w-0 space-y-2">
                <DsSkeleton variant="text" animation="wave" sx={{ width: "70%", height: 16 }} />
                <DsSkeleton variant="text" animation="wave" sx={{ width: "45%", height: 14 }} />
              </div>
              <DsSkeleton
                variant="text"
                animation="wave"
                sx={{
                  width: 72,
                  height: 20,
                  flexShrink: 0,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base md:text-lg font-bold text-[#282828] shrink-0">
          {t("points-summary", "recentTransactions.title")}
        </h3>
        <div className="flex items-center gap-3 md:gap-4 shrink-0">
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className={cn(
              "relative z-10 flex items-center gap-1 text-[11px] md:text-[12px] font-semibold text-[#A11450] uppercase hover:underline whitespace-nowrap cursor-pointer touch-manipulation min-h-9 px-1 disabled:opacity-50",
              !showDownloadOnMobile && "max-md:hidden"
            )}
            aria-label={t("points-summary", "recentTransactions.download")}
          >
            <RiDownloadLine size={14} className="md:w-4 md:h-4" />
            {t("points-summary", "recentTransactions.download")}
          </button>
          <DropdownMenuRoot modal={false}>
            <DropdownMenuTrigger
              asChild
              className="flex items-center gap-1 border border-[#D1D1D1] rounded-md px-3 py-1.5 text-sm text-[#404040] font-medium hover:bg-neutral-50 transition-colors cursor-pointer"
            >
              <button type="button" className="flex items-center gap-1">
                {t(
                  "points-summary",
                  `recentTransactions.${FILTER_OPTIONS.find((o) => o.value === transactionFilter)?.labelKey ?? "filterAll"}`
                )}
                <ChevronDown size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-[8rem] rounded-md border border-[#D1D1D1] shadow-md bg-white p-1"
            >
              {FILTER_OPTIONS.map((opt) => (
                <DropdownMenuItem
                  key={opt.value}
                  className="cursor-pointer px-3 py-2 text-sm text-[#404040] hover:bg-neutral-50 rounded-sm"
                  onClick={() => onTransactionFilterChange?.(opt.value)}
                >
                  {t("points-summary", `recentTransactions.${opt.labelKey}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenuRoot>
        </div>
      </div>

      <div ref={scrollContainerRef} className="max-h-[800px] overflow-y-auto md:pr-4">
        {transactions.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-[#737373] mb-4">
              {t("points-summary", "recentTransactions.noResultsForFilter")}
            </p>
            {hasMore && (
              <div ref={sentinelRef} className="flex flex-col items-center gap-3 py-2">
                {isLoadingMore ? (
                  <Loader2 size={24} className="animate-spin text-primary" />
                ) : (
                  <button
                    type="button"
                    onClick={onLoadMore}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {t("points-summary", "recentTransactions.loadMore") || "Load more"}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-dashed divide-[#D1D1D1] md:divide-solid md:divide-neutral-200">
              {transactions.map((transaction) => (
                <TransactionItem key={transaction.lmsTransactionId} transaction={transaction} />
              ))}
            </div>
            {hasMore && (
              <div ref={sentinelRef} className="flex flex-col items-center gap-3 py-6">
                {isLoadingMore ? (
                  <Loader2 size={24} className="animate-spin text-primary" />
                ) : (
                  <button
                    type="button"
                    onClick={onLoadMore}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {t("points-summary", "recentTransactions.loadMore") || "Load more"}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface TransactionItemProps {
  transaction: LmsTransaction;
}

const INR_CURRENCY_CODE = "356";

function isInrCurrency(code?: string | null): boolean {
  if (!code) return true;
  return code === INR_CURRENCY_CODE || getCurrencyCodeFromNumeric(code) === "INR";
}

function TransactionAmountDisplay({ transaction }: TransactionItemProps): ReactElement | null {
  const { t } = useContent();
  const isDebitCard = transaction.channelCode === "DC";

  const displayAmount = isDebitCard
    ? (transaction.transactionAmount ?? transaction.sourceTransactionAmount)
    : transaction.sourceTransactionAmount;

  if (displayAmount == null) return null;

  const primaryCurrency = isDebitCard
    ? INR_CURRENCY_CODE
    : (transaction.sourceTransactionCurrency ?? INR_CURRENCY_CODE);

  const primaryCurrencyCode = getCurrencyCodeFromNumeric(primaryCurrency);

  const dcOriginalCurrency = transaction.transactionCurrency;
  const isDcInternational = isDebitCard && !isInrCurrency(dcOriginalCurrency);

  if (!isDebitCard) {
    return (
      <span className="text-sm font-semibold text-[#282828]">
        <span className="md:hidden">
          {primaryCurrency === INR_CURRENCY_CODE ? "₹" : `${primaryCurrencyCode} `}
          {formatPaiseAmount(displayAmount)}
        </span>
        <span className="hidden md:inline">
          {primaryCurrencyCode} {formatPaiseAmount(displayAmount)}
        </span>
      </span>
    );
  }

  return (
    <span className="text-sm font-semibold text-[#282828]">
      <span className="md:hidden">
        {primaryCurrency === INR_CURRENCY_CODE ? "₹" : `${primaryCurrencyCode} `}
        {formatPaiseAmount(displayAmount)}
      </span>
      <span className="hidden md:inline">
        {primaryCurrencyCode} {formatPaiseAmount(displayAmount)}
      </span>
      {isDcInternational && (
        <span className="text-xs font-normal text-[#737373] ml-1">
          {" "}
          {t("points-summary", "recentTransactions.converted", {
            currency: getCurrencyCodeFromNumeric(dcOriginalCurrency),
          })}
        </span>
      )}
    </span>
  );
}

function TransactionItem({ transaction }: TransactionItemProps): ReactElement {
  const { t } = useContent();
  const points =
    transaction.pointsCredited || transaction.pointsDebited || transaction.pointsAdjusted || 0;
  const channel = transaction.channelName;

  const isNegative = transaction.transactionType === 1;

  const transactionDateLabel = formatTransactionDateShort(transaction.lmsTransactionDate);

  return (
    <div className="py-4 flex gap-3">
      <div
        className={cn(
          "size-10 rounded-full border-2 border-neutral-200 flex items-center justify-center shrink-0 mt-0.5",
          isNegative && "bg-primary border-none"
        )}
      >
        {isNegative ? (
          <Image src={properPath("/assets/mobile_bank_logo.svg")} alt="" width={18} height={18} />
        ) : (
          <ShoppingBag size={18} className="text-[#737373]" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-semibold text-[#282828] mb-1 text-sm">
          {transaction.lmsTransactionNarration ||
            t("points-summary", "recentTransactions.notAvailable")}
        </p>

        <div className="flex items-center gap-1.5 text-xs text-[#6E6E6E]">
          <span className="uppercase whitespace-nowrap md:normal-case">
            <span className="md:hidden">{transactionDateLabel}</span>
            <span className="hidden md:inline">
              {formatDateHumanized(transaction.lmsTransactionDate)}
            </span>
          </span>
          {channel && (
            <>
              <span>•</span>
              <span className="whitespace-nowrap">{channel}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col items-end shrink-0">
        <TransactionAmountDisplay transaction={transaction} />
        <div
          className={cn(
            "flex items-center gap-0.5 text-sm font-bold",
            isNegative ? "text-red-400" : "text-green-600"
          )}
        >
          {isNegative ? (
            <MoveUpRight size={12} strokeWidth={3} />
          ) : (
            <MoveDownLeft size={12} strokeWidth={3} />
          )}
          <ActiveCurrencyIcon size={16} />
          <span>{formatPoints(points)}</span>
        </div>
      </div>
    </div>
  );
}

export default RecentTransactions;
