"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getLmsAxiosClient } from "@/apis/lms/axiosClient";
import { probeProfileSummarySession } from "@/apis/lms/profileApis";
import { useAuthStore } from "@/app/(login)/authStore";
import { isLoginTransitionActive } from "@/app/(login)/loginTransition";

const PROBE_THROTTLE_MS = 15_000;

export function useIbSsoSessionWatch() {
  const { isLoggedIn } = useAuthStore();
  const queryClient = useQueryClient();

  const lastProbeAtRef = useRef(0);
  const isProbingRef = useRef(false);

  const probe = useCallback(async () => {
    if (isProbingRef.current || isLoginTransitionActive()) return;
    if (Date.now() - lastProbeAtRef.current < PROBE_THROTTLE_MS) return;

    isProbingRef.current = true;
    lastProbeAtRef.current = Date.now();

    try {
      await probeProfileSummarySession(queryClient, getLmsAxiosClient());
    } catch {
      // 401 handled when the next authenticated call uses useAxios.
    } finally {
      isProbingRef.current = false;
    }
  }, [queryClient]);

  useEffect(() => {
    if (!isLoggedIn) return;

    const onVisible = () => {
      if (document.visibilityState === "visible") void probe();
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", probe);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", probe);
    };
  }, [isLoggedIn, probe]);
}
