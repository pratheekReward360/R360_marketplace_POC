"use client";

import { DsSkeleton } from "@am92/react-design-system";

/**
 * Skeleton for search results list (used in MobileSearchOverlay and DesktopSearchBar)
 * Responsive: compact for overlay, full for desktop dropdown
 */
export function SearchResultsSkeleton({ compact = false }: { compact?: boolean }) {
  const imgSize = compact ? 44 : 56;
  const itemCount = compact ? 3 : 4;

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center mb-3 gap-2">
        <DsSkeleton
          variant="text"
          animation="wave"
          sx={{ width: compact ? 100 : 120, height: compact ? 16 : 20, flexShrink: 0 }}
        />
        <DsSkeleton
          variant="text"
          animation="wave"
          sx={{ width: compact ? 48 : 60, height: compact ? 14 : 16, flexShrink: 0 }}
        />
      </div>
      <div className={compact ? "space-y-1.5" : "space-y-3"}>
        {Array.from({ length: itemCount }).map((_, i) => (
          <div key={i} className="flex items-center gap-2 md:gap-3 p-1.5 md:p-2">
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: imgSize,
                height: imgSize,
                minWidth: imgSize,
                minHeight: imgSize,
                borderRadius: 1.5,
                flexShrink: 0,
              }}
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <DsSkeleton variant="text" animation="wave" sx={{ width: "85%", height: 14 }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: "55%", height: 12 }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: 56, height: 14 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
