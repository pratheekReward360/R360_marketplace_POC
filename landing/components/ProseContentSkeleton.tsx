"use client";

import { DsSkeleton } from "@am92/react-design-system";

/**
 * Skeleton loader for prose-style static content pages
 * (Contact Us, Privacy Policy, Terms & Conditions)
 * Responsive: narrower on mobile, full on desktop
 */
export function ProseContentSkeleton() {
  return (
    <div className="prose prose-foreground max-w-none space-y-4 md:space-y-6">
      {/* Title */}
      <div className="w-full max-w-[280px] md:max-w-[400px]">
        <DsSkeleton variant="text" animation="wave" sx={{ width: "100%", height: 28 }} />
      </div>

      {/* Paragraph lines */}
      {[1, 2, 3, 4, 5].map((i) => (
        <DsSkeleton
          key={i}
          variant="text"
          animation="wave"
          sx={{
            width: i === 3 ? "95%" : i === 5 ? "70%" : "100%",
            height: 16,
          }}
        />
      ))}

      {/* Subheading */}
      <div className="w-full max-w-[200px] md:max-w-[280px] pt-2 md:pt-6">
        <DsSkeleton variant="text" animation="wave" sx={{ width: "100%", height: 24 }} />
      </div>

      {/* More paragraph lines */}
      {[1, 2, 3, 4].map((i) => (
        <DsSkeleton
          key={i}
          variant="text"
          animation="wave"
          sx={{
            width: i === 2 ? "90%" : "100%",
            height: 16,
          }}
        />
      ))}
    </div>
  );
}
