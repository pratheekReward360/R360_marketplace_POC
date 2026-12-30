"use client";

import {
  DsCssBaseline,
  DsNotistackProvider,
  getTheme,
  ThemeProvider,
} from "@am92/react-design-system";
import ReactQueryProvider from "@/Provider/ReactQueryProvider";
import { ContentProvider } from "@/Provider/ContentProvider";
import HeaderWrapper from "@/components/HeaderWrapper";
import FooterWrapper from "@/components/FooterWrapper";
import LoginPromptDialog from "@/app/(login)/LoginPromptDialog";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import OfflineBanner from "@/components/OfflineBanner";
import OrientationLock from "@/components/OrientationLock";
import { Suspense, useEffect, useState } from "react";
import Spinner from "@/components/Spinner";
import EmergencyNotification from "@/components/EmergencyNotification";
import { StatusModalProvider } from "@/Provider/StatusModalProvider";
import AuthReadyGate from "@/components/AuthReadyGate";

const AppTheme = getTheme();

interface ThemeProviderWrapperProps {
  children: React.ReactNode;
}

export default function ThemeProviderWrapper({ children }: ThemeProviderWrapperProps) {
  const [isDesktop, setIsDesktop] = useState(false);

  // Force light mode by preventing dark class and ensuring color-scheme is light
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "light";
    document.documentElement.removeAttribute("data-theme");

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "attributes") {
          const target = mutation.target as HTMLElement;
          if (target === document.documentElement) {
            if (target.classList.contains("dark")) {
              target.classList.remove("dark");
            }
            if (target.getAttribute("data-theme") === "dark") {
              target.removeAttribute("data-theme");
            }
            if (target.style.colorScheme !== "light") {
              target.style.colorScheme = "light";
            }
          }
        }
      });
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });

    // Check screen size
    const checkScreenSize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", checkScreenSize);
    };
  }, []);

  return (
    <ThemeProvider theme={AppTheme} defaultMode="light" storageManager={null}>
      <DsCssBaseline>
        <DsNotistackProvider
          autoHideDuration={3000}
          anchorOrigin={{
            horizontal: "right",
            vertical: isDesktop ? "top" : "bottom",
          }}
          style={
            isDesktop
              ? {
                  top: "100px",
                }
              : undefined
          }
        >
          <ContentProvider>
            <ReactQueryProvider>
              <StatusModalProvider>
                <ServiceWorkerRegistration />
                <OfflineBanner />
                <OrientationLock>
                  <EmergencyNotification />
                  <HeaderWrapper />
                  <LoginPromptDialog />

                  <main className="flex-grow min-h-screen">
                    <AuthReadyGate>
                      <Suspense fallback={<Spinner />}>{children}</Suspense>
                    </AuthReadyGate>
                  </main>

                  <FooterWrapper />
                </OrientationLock>
              </StatusModalProvider>
            </ReactQueryProvider>
          </ContentProvider>
        </DsNotistackProvider>
      </DsCssBaseline>
    </ThemeProvider>
  );
}
