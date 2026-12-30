"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "@/hooks/useOffline";
import { useContent } from "@/Provider/ContentProvider";

export default function OfflineBanner() {
  const isOffline = useOffline();
  const { t } = useContent();

  // Don't render if online
  if (!isOffline) return null;

  return (
    <div className="w-full h-10 bg-amber-500 text-white px-4 flex items-center justify-center gap-2 text-sm font-medium z-50 fixed top-0 left-0 right-0 shadow-md">
      <WifiOff className="w-4 h-4 flex-shrink-0" />
      <span className="text-center">
        {t("common", "messages.offlineBanner") ||
          "You are offline and seeing the saved version of the website"}
      </span>
    </div>
  );
}
