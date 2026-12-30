"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { getLmsAxiosClient } from "@/apis/lms/axiosClient";
import { probeProfileSummarySession } from "@/apis/lms/profileApis";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { useAuthStore } from "@/app/(login)/authStore";
import { isLoginTransitionActive } from "@/app/(login)/loginTransition";

const ACTIVITY_EVENTS = ["keydown", "touchstart", "pointerdown", "click", "wheel", "scroll"] as const;
const ACTIVITY_THROTTLE_MS = 1000;
const KEEPALIVE_INTERVAL_MS = 3 * 60 * 1000;
const DEFAULT_IDLE_MINUTES = 10;
const MB_IDLE_MINUTES = 5;

function idleTimeoutMs(isInMobileApp: boolean): number {
  const raw = Number(
    isInMobileApp
      ? process.env.NEXT_PUBLIC_MB_SESSION_IDLE_TIMEOUT_MINUTES
      : process.env.NEXT_PUBLIC_SESSION_IDLE_TIMEOUT_MINUTES
  );
  const minutes =
    Number.isFinite(raw) && raw > 0 ? raw : isInMobileApp ? MB_IDLE_MINUTES : DEFAULT_IDLE_MINUTES;
  return minutes * 60 * 1000;
}

function eventOpts(event: (typeof ACTIVITY_EVENTS)[number]): AddEventListenerOptions {
  return event === "scroll" || event === "wheel"
    ? { capture: true, passive: true }
    : { passive: true };
}

function pingAxisMbSession(): void {
  try {
    const axisApp = (window as Window & { AxisApp?: { keepSessionAlive?: (p?: string) => void } })
      .AxisApp;

    if (/Android/i.test(navigator.userAgent)) {
      axisApp?.keepSessionAlive?.("");
      return;
    }

    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      iframe.src = "invoke:keepSessionAlive~dummy data";
      document.body.appendChild(iframe);
      window.setTimeout(() => iframe.remove(), 100);
    }
  } catch {
    // Bridge unavailable outside Axis WebView.
  }
}

export function useIdleSessionLogout() {
  const { isLoggedIn, isInMobileApp } = useAuthStore();
  const { handleLogout } = useAuthHelper();
  const queryClient = useQueryClient();

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nativeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const handleLogoutRef = useRef(handleLogout);
  const lastActivityAtRef = useRef(0);
  const lastLmsKeepAliveAtRef = useRef(0);
  const lmsProbeInFlightRef = useRef(false);

  useEffect(() => {
    handleLogoutRef.current = handleLogout;
  }, [handleLogout]);

  useEffect(() => {
    if (!isLoggedIn) return;

    const timeoutMs = idleTimeoutMs(isInMobileApp);
    const now = Date.now();
    lastActivityAtRef.current = now;
    lastLmsKeepAliveAtRef.current = now;

    const clearIdleTimer = () => {
      if (!idleTimerRef.current) return;
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    };

    const clearNativeInterval = () => {
      if (!nativeIntervalRef.current) return;
      clearInterval(nativeIntervalRef.current);
      nativeIntervalRef.current = null;
    };

    const scheduleIdleLogout = () => {
      clearIdleTimer();
      idleTimerRef.current = setTimeout(() => {
        if (isLoginTransitionActive()) {
          scheduleIdleLogout();
          return;
        }
        void handleLogoutRef.current({ sessionExpired: true });
      }, timeoutMs);
    };

    const keepLmsAlive = () => {
      if (isLoginTransitionActive() || lmsProbeInFlightRef.current) return;
      if (Date.now() - lastLmsKeepAliveAtRef.current < KEEPALIVE_INTERVAL_MS) return;

      lmsProbeInFlightRef.current = true;
      lastLmsKeepAliveAtRef.current = Date.now();

      void probeProfileSummarySession(queryClient, getLmsAxiosClient())
        .catch((error) => {
          if ((error as AxiosError)?.response?.status === 401) {
            void handleLogoutRef.current({ sessionExpired: true });
          }
        })
        .finally(() => {
          lmsProbeInFlightRef.current = false;
        });
    };

    const onActivity = () => {
      const t = Date.now();
      if (t - lastActivityAtRef.current < ACTIVITY_THROTTLE_MS) return;
      lastActivityAtRef.current = t;
      scheduleIdleLogout();
      keepLmsAlive();
    };

    const onMbNativeTick = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivityAtRef.current > KEEPALIVE_INTERVAL_MS) return;
      pingAxisMbSession();
    };

    const startMbNativeKeepAlive = () => {
      if (nativeIntervalRef.current) return;
      pingAxisMbSession();
      nativeIntervalRef.current = setInterval(onMbNativeTick, KEEPALIVE_INTERVAL_MS);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") startMbNativeKeepAlive();
      else clearNativeInterval();
    };

    scheduleIdleLogout();
    for (const event of ACTIVITY_EVENTS) {
      document.addEventListener(event, onActivity, eventOpts(event));
    }

    if (isInMobileApp) {
      document.addEventListener("visibilitychange", onVisibilityChange);
      if (document.visibilityState === "visible") startMbNativeKeepAlive();
    }

    return () => {
      clearIdleTimer();
      clearNativeInterval();
      if (isInMobileApp) {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      for (const event of ACTIVITY_EVENTS) {
        document.removeEventListener(event, onActivity, eventOpts(event));
      }
    };
  }, [isInMobileApp, isLoggedIn, queryClient]);
}
