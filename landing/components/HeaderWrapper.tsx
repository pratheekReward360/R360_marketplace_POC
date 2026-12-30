"use client";

import React from "react";
import Header from "./Header";
import MobileAppHeader from "./MobileAppHeader";
import { useOffline } from "@/hooks/useOffline";
import { useAuthStore } from "@/app/(login)/authStore";
import { useEmergencyNotification } from "@/hooks/useEmergencyNotification";
import { cn } from "@/lib/utils";

const HeaderWrapper: React.FC = () => {
  const isOffline = useOffline();
  const { isInMobileApp } = useAuthStore();
  const { isVisible: isNotificationVisible } = useEmergencyNotification();
  const topOffset = (isOffline ? 40 : 0) + (isNotificationVisible ? 40 : 0);

  return (
    <>
      <div
        id="header-top-spacer"
        style={{
          height: `${topOffset}px`,
          display: isNotificationVisible || isOffline ? "block" : "none",
        }}
      />

      {isInMobileApp && <MobileAppHeader />}

      <div
        className={cn("sticky left-0 right-0 z-40 w-full", isInMobileApp ? "hidden" : "")}
        style={{ top: `${topOffset}px` }}
      >
        <Header />
      </div>
    </>
  );
};

export default HeaderWrapper;
