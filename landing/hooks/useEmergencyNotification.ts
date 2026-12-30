"use client";

import { useGetLandingPageData } from "@/apis/cms/cmsApis";
import { useEffect, useState } from "react";
import { useEmergencyNotificationStore } from "./useEmergencyNotificationStore";

export function useEmergencyNotification() {
  const { data: landingPageData, isLoading } = useGetLandingPageData();
  const {
    isDismissed,
    dismiss: setGlobalDismissed,
    resetDismissal,
  } = useEmergencyNotificationStore();
  const [isVisible, setIsVisible] = useState(false);
  const [content, setContent] = useState<string | null>(null);

  useEffect(() => {
    if (landingPageData?.notification) {
      const notification = landingPageData.notification;

      if (notification?.dealText) {
        const text = notification.dealText;
        const dismissedContent = localStorage.getItem("emergency_notification_dismissed");

        if (dismissedContent !== text) {
          resetDismissal();
          setContent(text);
          setIsVisible(true);
        } else {
          setIsVisible(false);
        }
      } else {
        setIsVisible(false);
      }
    } else {
      setIsVisible(false);
    }
  }, [landingPageData, resetDismissal]);

  const finalIsVisible = isVisible && !isDismissed;

  const dismiss = () => {
    if (content) {
      localStorage.setItem("emergency_notification_dismissed", content);
      setGlobalDismissed();
    }
  };

  return {
    isVisible: finalIsVisible,
    content,
    isLoading,
    dismiss,
  };
}
