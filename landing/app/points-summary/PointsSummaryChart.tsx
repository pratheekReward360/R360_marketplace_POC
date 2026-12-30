"use client";

import { ReactElement, useMemo, useState } from "react";
import { PointsSummary, RewardPoint } from "@/apis/lms/entities";
import { useContent } from "@/Provider/ContentProvider";
import { formatPoints } from "@/lib/utils";
import { formatDateDDMMYYYY } from "@/lib/dateUtils";
import { DsPieChart, DsSkeleton, getDataVisCatColors } from "@am92/react-design-system";
import {
  DrawerRoot,
  DrawerContent,
  DrawerHeader,
  DrawerClose,
  DrawerTitle,
} from "@/components/ui/drawer";
import { DialogRoot, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { X, ChevronRight } from "lucide-react";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";

const CHART_COLORS = [
  "#C578D3", // purple
  "#D84646", // red
  "#5273CC", // blue
  "#D87D23", // orange
  "#29A597", // teal
  "#2750C2", // dark blue
  "#A03333", // dark red
];

interface PointsSummaryChartProps {
  data?: PointsSummary[];
  isLoading: boolean;
}

function PointsSummaryChart({ data, isLoading }: PointsSummaryChartProps): ReactElement | null {
  const { t } = useContent();
  const [selectedChannel, setSelectedChannel] = useState<PointsSummary | null>(null);
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const chartData = useMemo(
    () =>
      (data || []).map((item) => ({
        id: item.channelCode,
        label: item.channelName,
        value: item.pointsEarned,
      })),
    [data]
  );

  const totalPoints = useMemo(
    () => chartData.reduce((sum, item) => sum + (item.value || 0), 0),
    [chartData]
  );

  if (isLoading) {
    return (
      <section className="md:rounded-2xl md:border md:border-[#F2E6ED] md:bg-white md:p-6 md:shadow-sm">
        <DsSkeleton
          variant="text"
          animation="wave"
          sx={{
            width: "70%",
            height: 24,
            mb: 2,
          }}
        />
        <DsSkeleton
          variant="rectangular"
          animation="wave"
          sx={{
            width: "100%",
            height: 280,
            borderRadius: 12,
          }}
        />
      </section>
    );
  }

  if (!chartData.length) {
    return null;
  }

  return (
    <section className="md:rounded-2xl md:border md:border-[#F2E6ED] md:bg-white md:p-6 md:shadow-sm">
      {/* Lifetime Earnings banner */}
      <div className="flex justify-center mb-4 md:mb-6">
        <div
          className="w-full bg-[#E8F5F5] px-4 py-3 text-center rounded-lg md:max-w-sm md:rounded-sm"
          style={{ fontFamily: "var(--font-lato), Lato, sans-serif" }}
        >
          <span
            className="inline-block"
            style={{
              fontWeight: 400,
              fontSize: "16px",
              lineHeight: "24px",
              letterSpacing: "0.16px",
              color: "#282828",
              paddingRight: "4px",
            }}
          >
            {t("points-summary", "pointsSummary.lifetimeEarningsTitle") || "Lifetime Earnings"}:
          </span>
          <span
            className="inline-block"
            style={{
              fontWeight: 700,
              fontSize: "16px",
              lineHeight: "24px",
              letterSpacing: "0.16px",
              color: "var(--sz-colour-typography-typical, #165964)",
            }}
          >
            {formatPoints(totalPoints)}{" "}
            {t("points-summary", "pointsSummary.pointsSuffix") || "points"}
          </span>
        </div>
      </div>

      <div className="flex justify-center mb-4 md:mb-6">
        <div className="w-[260px] h-[260px] pointer-events-none md:pointer-events-auto">
          <DsPieChart
            colors={getDataVisCatColors}
            height={260}
            width={260}
            hideLegend
            margin={{ top: 10, bottom: 10, left: 10, right: 10 }}
            series={[
              {
                data: chartData,
                innerRadius: 50,
                outerRadius: 100,
                paddingAngle: 5,
              },
            ]}
          />
        </div>
      </div>

      {/* Mobile: Horizontally scrollable category cards */}
      <div className="flex gap-3 overflow-x-auto pb-1 w-full md:hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(data || []).map((item, index) => (
          <button
            key={item.channelCode}
            type="button"
            onClick={() => setSelectedChannel(item)}
            className="flex flex-col shrink-0 min-w-[148px] text-left group border border-[#E0E0E0] rounded-lg bg-white px-3 py-3"
          >
            <div className="flex items-center gap-2 mb-2 min-w-0">
              <span
                className="shrink-0 w-3 h-3 rounded-sm"
                style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
              />
              <span className="text-sm font-medium text-[#282828] truncate">
                {item.channelName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <ActiveCurrencyIcon size={16} className="shrink-0" />
                <span className="text-sm font-bold text-[#282828]">
                  {formatPoints(item.pointsEarned)}
                </span>
              </div>
              <ChevronRight
                size={16}
                className="shrink-0 text-primary group-hover:opacity-90 transition-opacity"
              />
            </div>
          </button>
        ))}
      </div>

      {/* Desktop: Vertical legend list */}
      <div className="hidden md:block space-y-3">
        {(data || []).map((item, index) => (
          <button
            key={item.channelCode}
            type="button"
            onClick={() => setSelectedChannel(item)}
            className="flex items-center justify-between w-full text-left group hover:bg-neutral-50 rounded-lg px-2 py-2 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="shrink-0 w-3 h-3 rounded-sm"
                style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
              />
              <span className="text-sm font-medium text-[#404040] truncate">
                {item.channelName}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <ActiveCurrencyIcon size={16} />
              <span className="text-sm font-semibold text-[#404040]">
                {formatPoints(item.pointsEarned)}
              </span>
              <ChevronRight
                size={16}
                className="text-primary group-hover:translate-x-0.5 transition-transform"
              />
            </div>
          </button>
        ))}
      </div>

      <ChannelDetailView
        channel={selectedChannel}
        open={!!selectedChannel}
        onOpenChange={(open) => !open && setSelectedChannel(null)}
        isDesktop={isDesktop}
      />
    </section>
  );
}

interface ChannelDetailViewProps {
  channel: PointsSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDesktop: boolean;
}

const CARD_BAR_COLORS = ["#C578D3", "#A855C7", "#9333EA"];

function ChannelDetailContent({
  channel,
  t,
}: {
  channel: PointsSummary;
  t: (section: keyof import("@/config").ContentConfig, path: string) => string;
}) {
  const totalEarned = channel.pointsEarned;
  const rewardPoints = channel.rewardPoints || [];
  const expiring = rewardPoints.reduce((sum, r) => sum + (r.pointsToExpire || 0), 0);

  const formatExpiryDate = (date: string | number | undefined) => {
    if (!date) return "";
    if (typeof date === "number" && date < 10000000000) return ""; // likely points count, not timestamp
    const d = typeof date === "number" ? new Date(date) : new Date(Date.parse(date));
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
  };

  const expiryLabel = formatExpiryDate(channel.expiryDate);

  return (
    <>
      <DialogTitle className="text-xl font-bold text-[#404040] mb-4">
        {channel.channelName}
      </DialogTitle>

      <div className="mb-6 text-center">
        <p className="text-base font-normal text-[#737373] mb-1">
          {t("points-summary", "pointsSummary.totalEarned") || "TOTAL EARNED"}
        </p>
        <div className="flex items-center justify-center gap-2 mb-2">
          <ActiveCurrencyIcon size={24} />
          <span className="text-lg font-bold text-[#404040]">{formatPoints(totalEarned)}</span>
        </div>
        {expiring > 0 && (
          <p className="text-sm text-[#404040]">
            <span className="font-bold">{formatPoints(expiring)} points</span>
            {expiryLabel
              ? ` ${t("points-summary", "pointsSummary.expiresOn") || "expires on"} ${expiryLabel}`
              : ` ${t("points-summary", "pointsSummary.pointsExpire") || "expires soon"}`}
          </p>
        )}
      </div>

      {rewardPoints.length > 0 && (
        <div className="space-y-3">
          <div className="h-2 w-full rounded-full overflow-hidden flex bg-neutral-100">
            {rewardPoints.map((rp, i) => {
              const pct = totalEarned > 0 ? (rp.pointEarned / totalEarned) * 100 : 0;
              return (
                <div
                  key={rp.cardName}
                  className="h-full transition-all"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: CARD_BAR_COLORS[i % CARD_BAR_COLORS.length],
                  }}
                />
              );
            })}
          </div>

          <ul className="space-y-2">
            {rewardPoints.map((rp: RewardPoint, i) => (
              <li
                key={rp.cardName}
                className="flex items-center justify-between gap-2 py-1 border-b border-dashed border-neutral-200 last:border-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="shrink-0 w-2 h-2 rounded-full"
                    style={{ backgroundColor: CARD_BAR_COLORS[i % CARD_BAR_COLORS.length] }}
                  />
                  <span className="font-medium text-[#404040] truncate">{rp.cardName}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <ActiveCurrencyIcon size={18} />
                  <span className="font-semibold text-primary">{formatPoints(rp.pointEarned)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(channel.lastEarnDate ?? channel.lastEarnedPoints ?? channel.pointsUpdatedTill) && (
        <div className="mt-6 pt-4 border-t border-neutral-200 space-y-2">
          {channel.lastEarnDate != null && (
            <div className="flex justify-between text-sm">
              <span className="text-[#404040]">
                {t("points-summary", "pointsSummary.lastEarnDate") || "Last earn date"} :
              </span>
              <span className="font-bold text-[#404040]">
                {formatDateDDMMYYYY(channel.lastEarnDate)}
              </span>
            </div>
          )}
          {channel.lastEarnedPoints != null && (
            <div className="flex justify-between text-sm">
              <span className="text-[#404040]">
                {t("points-summary", "pointsSummary.lastEarnedPoints") || "Last earned points"} :
              </span>
              <span className="font-bold text-[#404040]">
                {formatPoints(channel.lastEarnedPoints)} points
              </span>
            </div>
          )}
          {channel.pointsUpdatedTill != null && (
            <div className="flex justify-between text-sm">
              <span className="text-[#404040]">
                {t("points-summary", "pointsSummary.pointsUpdatedTill") ||
                  "Points are updated till"}{" "}
                :
              </span>
              <span className="font-bold text-[#404040]">
                {formatDateDDMMYYYY(channel.pointsUpdatedTill)}
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function ChannelDetailView({
  channel,
  open,
  onOpenChange,
  isDesktop,
}: ChannelDetailViewProps): ReactElement | null {
  const { t } = useContent();

  if (!channel) return null;

  const content = <ChannelDetailContent channel={channel} t={t} />;

  if (isDesktop) {
    return (
      <DialogRoot open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="bg-white max-w-md rounded-xl p-6 shadow-lg"
          showCloseButton={true}
        >
          <div className="pr-8">{content}</div>
        </DialogContent>
      </DialogRoot>
    );
  }

  return (
    <DrawerRoot open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-white max-h-[85vh] rounded-t-xl overflow-hidden">
        <div className="bg-white max-h-[85vh] overflow-y-auto">
          <DrawerHeader className="absolute top-2 right-2 z-20 p-0">
            <DrawerClose asChild>
              <button
                type="button"
                className="rounded-full p-2 bg-neutral-200 hover:bg-neutral-300 transition-colors"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </DrawerClose>
          </DrawerHeader>

          <div className="p-6 pt-12">
            <DrawerTitle className="sr-only">{channel.channelName}</DrawerTitle>
            {content}
          </div>
        </div>
      </DrawerContent>
    </DrawerRoot>
  );
}

export default PointsSummaryChart;
