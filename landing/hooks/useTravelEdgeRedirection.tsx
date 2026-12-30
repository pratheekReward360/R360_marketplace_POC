"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Loader2 } from "lucide-react";
import { useGetEdgeComToken } from "@/apis/lms/customerAuthApis";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuthStore } from "@/app/(login)/authStore";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/bodyScrollLock";
import { useContent } from "@/Provider/ContentProvider";
import type { EdgeComToken } from "@/apis/lms/entities";

const PARTNER_ID_IB = "ER_IBB";
const PARTNER_ID_MB = "ER_MBB";

type OverlayPhase = "idle" | "loading" | "redirecting" | "error";

export function useTravelEdgeRedirection() {
  const travelEdgeUrl = process.env.NEXT_PUBLIC_TRAVEL_EDGE_URL ?? "";
  const publicPath = "/travel";
  const ssoPath = "/travel/api/common/api/v2/ssoLogin";

  const { t } = useContent();
  const isMobileViewport = useIsMobile();
  const { isLoggedIn, isInMobileApp } = useAuthStore();

  const partnerId = isInMobileApp ? PARTNER_ID_MB : PARTNER_ID_IB;
  const channel = isInMobileApp || isMobileViewport ? "2" : "1";
  const webview = isInMobileApp ? "true" : "false";

  const redirectingMessage =
    t("footer", "travelEdge.redirecting") || "Redirecting to Travel Edge...";
  const preparingMessage = t("footer", "travelEdge.preparing") || "Preparing Travel Edge...";
  const pleaseWaitMessage =
    t("footer", "travelEdge.pleaseWait") || "Please wait till we redirect you to Travel Edge.";
  const unavailableMessage =
    t("footer", "travelEdge.unavailable") ||
    "Travel Edge is temporarily unavailable. Please try again later.";
  const errorTitle = t("footer", "travelEdge.errorTitle") || "Travel Edge error";
  const dismissLabel = t("footer", "travelEdge.dismiss") || "Dismiss";
  const ariaRedirecting = t("footer", "travelEdge.ariaRedirecting") || "Redirecting to Travel Edge";
  const ariaError = t("footer", "travelEdge.ariaError") || "Travel Edge error";

  const tokenParams = useMemo(
    () => ({
      partnerId,
      channel,
    }),
    [channel, partnerId]
  );

  const {
    data,
    isFetching: isLoading,
    isError,
    refetch,
  } = useGetEdgeComToken(tokenParams, {
    enabled: isLoggedIn,
    retry: 1,
    retryDelay: 1000,
  });

  const [phase, setPhase] = useState<OverlayPhase>("idle");
  const [overlayMessage, setOverlayMessage] = useState(redirectingMessage);
  const [pendingTokenFetch, setPendingTokenFetch] = useState(false);
  const [mounted, setMounted] = useState(false);
  const scrollYRef = useRef(0);
  const hasSubmittedRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const releaseOverlay = useCallback(() => {
    setPhase("idle");
    setPendingTokenFetch(false);
    setOverlayMessage(redirectingMessage);
    hasSubmittedRef.current = false;
    unlockBodyScroll(scrollYRef.current);
  }, [redirectingMessage]);

  const startBlockingOverlay = useCallback((message: string) => {
    flushSync(() => {
      scrollYRef.current = lockBodyScroll();
      setOverlayMessage(message);
      setPhase("loading");
    });
  }, []);

  const showError = useCallback((message: string) => {
    flushSync(() => {
      setOverlayMessage(message);
      setPendingTokenFetch(false);
      setPhase("error");
    });
  }, []);

  const redirectPublic = useCallback(() => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;

    setPhase("redirecting");
    setOverlayMessage(redirectingMessage);
    window.location.href = `${travelEdgeUrl}${publicPath}`;
  }, [publicPath, redirectingMessage, travelEdgeUrl]);

  const redirectSso = useCallback(
    (token: EdgeComToken) => {
      if (hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;

      setPhase("redirecting");
      setOverlayMessage(redirectingMessage);

      const form = document.createElement("form");
      form.method = "POST";
      form.action = `${travelEdgeUrl}${ssoPath}`;
      form.style.display = "none";

      const payload: Record<string, string> = {
        accessToken: token.partnerId ?? "",
        custId: token.customerId ?? "",
        partnerID: partnerId,
        channelID: token.channelId ?? channel,
        mode: "2",
        webview,
      };

      Object.entries(payload).forEach(([key, value]) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = key;
        input.value = value;
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
    },
    [channel, partnerId, redirectingMessage, ssoPath, travelEdgeUrl, webview]
  );

  const redirectToTravelEdge = useCallback(() => {
    if (phase === "loading" || phase === "redirecting") return;

    hasSubmittedRef.current = false;

    if (!travelEdgeUrl) {
      startBlockingOverlay(unavailableMessage);
      showError(unavailableMessage);
      return;
    }

    startBlockingOverlay(isLoggedIn ? preparingMessage : redirectingMessage);

    if (!isLoggedIn) {
      redirectPublic();
      return;
    }

    if (isError) {
      showError(unavailableMessage);
      return;
    }

    if (isLoading || !data) {
      setOverlayMessage(preparingMessage);
      setPendingTokenFetch(true);
      void refetch();
      return;
    }

    redirectSso(data);
  }, [
    data,
    isError,
    isLoading,
    isLoggedIn,
    phase,
    preparingMessage,
    redirectPublic,
    redirectSso,
    redirectingMessage,
    refetch,
    showError,
    startBlockingOverlay,
    travelEdgeUrl,
    unavailableMessage,
  ]);

  useEffect(() => {
    if (!pendingTokenFetch) return;
    if (!isLoggedIn) {
      redirectPublic();
      setPendingTokenFetch(false);
      return;
    }
    if (isLoading) return;

    setPendingTokenFetch(false);

    if (isError || !data) {
      showError(unavailableMessage);
      return;
    }

    redirectSso(data);
  }, [
    data,
    isError,
    isLoading,
    isLoggedIn,
    pendingTokenFetch,
    redirectPublic,
    redirectSso,
    showError,
    unavailableMessage,
  ]);

  useEffect(() => {
    if (phase === "idle") return;

    const preventScroll = (e: Event) => {
      e.preventDefault();
    };

    const preventKeys = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase === "error") {
        releaseOverlay();
        return;
      }
      if (phase === "loading" || phase === "redirecting") {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("wheel", preventScroll, { passive: false });
    window.addEventListener("touchmove", preventScroll, { passive: false });
    window.addEventListener("keydown", preventKeys, true);

    return () => {
      window.removeEventListener("wheel", preventScroll);
      window.removeEventListener("touchmove", preventScroll);
      window.removeEventListener("keydown", preventKeys, true);
    };
  }, [phase, releaseOverlay]);

  const isBusy = phase === "loading" || phase === "redirecting";
  const showOverlay = phase !== "idle";

  const travelEdgeOverlay =
    mounted && showOverlay
      ? createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            role="alertdialog"
            aria-modal="true"
            aria-busy={isBusy}
            aria-label={phase === "error" ? ariaError : ariaRedirecting}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex w-full max-w-sm flex-col overflow-hidden rounded-xl bg-white shadow-xl">
              {isBusy ? (
                <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
                  <Loader2 className="h-10 w-10 shrink-0 animate-spin text-[#97144D]" aria-hidden />
                  <div className="space-y-2">
                    <p className="text-base font-semibold text-neutral-900">{overlayMessage}</p>
                    <p className="text-sm text-neutral-500">{pleaseWaitMessage}</p>
                  </div>
                </div>
              ) : phase === "error" ? (
                <>
                  <div className="px-5 py-4 text-center">
                    <p className="text-base font-semibold text-red-700">{errorTitle}</p>
                    <p className="mt-2 text-sm text-neutral-600">{overlayMessage}</p>
                  </div>
                  <div className="flex justify-center border-t border-neutral-200 px-5 py-4">
                    <button
                      type="button"
                      className="rounded-lg bg-[#97144D] px-4 py-2.5 text-sm font-semibold text-white"
                      onClick={releaseOverlay}
                    >
                      {dismissLabel}
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>,
          document.body
        )
      : null;

  return {
    redirectToTravelEdge,
    isLoading,
    isRedirecting: showOverlay,
    travelEdgeOverlay,
  };
}
