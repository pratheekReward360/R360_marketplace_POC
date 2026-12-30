"use client";

import { ReactElement, useCallback, useEffect, useMemo } from "react";
import { useContent } from "@/Provider/ContentProvider";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Spinner from "@/components/Spinner";
import { useInbSsoLogin, useInbSsoV2Login, type SsoLoginParams } from "@/apis/lms/inbSsoApis";
import { getSsoPayload } from "@/app/(login)/ssoActions";
import { toast } from "@/lib/toast";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { INB_SSO_KEY_PREFIX } from "@/app/(login)/constants";
import { restoreMobileAppContextIfNeeded, useAuthStore } from "@/app/(login)/authStore";
import { prepareFreshChannelSession } from "@/app/(login)/sessionCleanup";
import { isEdgeComPartner } from "@/app/(login)/ssoPartners";
import { AxiosError } from "axios";
import { LmsErrorResponse } from "@/apis/lms/entities";

const startedSsoTokens = new Set<string>();

function InbSsoLoginPage(): ReactElement {
  const { t } = useContent();
  const queryClient = useQueryClient();

  const searchParams = useSearchParams();
  const { token, isV2 } = useMemo(() => {
    const token = searchParams.get("token") || "";
    const isV2 = searchParams.get("v2") === "true";

    return { token, isV2 };
  }, [searchParams]);

  const { mutateAsync: inbSsoLogin } = useInbSsoLogin();
  const { mutateAsync: inbSsoV2Login } = useInbSsoV2Login();
  const { handleLoginSuccess, handleLogout } = useAuthHelper();
  const { setIsIbSsoLogin } = useAuthStore();

  const finishLogin = useCallback(async () => {
    setIsIbSsoLogin(true);
    await handleLoginSuccess("");
  }, [handleLoginSuccess, setIsIbSsoLogin]);

  const handleInbSsoLogin = useCallback(async () => {
    if (!token) {
      return;
    }

    if (startedSsoTokens.has(token)) {
      return;
    }
    startedSsoTokens.add(token);

    try {
      const payload = await getSsoPayload(INB_SSO_KEY_PREFIX, token);
      if (!payload) {
        throw new Error("Invalid or expired token");
      }

      const params = (payload as { params?: Record<string, unknown> })?.params;
      const edgeComReturn = isEdgeComPartner(params);

      await prepareFreshChannelSession({
        reason: edgeComReturn ? "ib-edgecom-return" : "ib-sso",
        queryClient,
      });
      restoreMobileAppContextIfNeeded();

      if (isV2) {
        await inbSsoV2Login(payload);
      } else {
        await inbSsoLogin(payload as SsoLoginParams);
      }

      await finishLogin();
    } catch (err) {
      const error = err as AxiosError;
      const data = error.response?.data as LmsErrorResponse;

      // A failed channel SSO must never fall back to an earlier LMS profile.
      await handleLogout();

      const msg = data?.statusDesc || t("login", "messages.loginFailedDescription");

      if (!(error as AxiosError & { _isToastShown?: boolean })._isToastShown) {
        toast.error(t("login", "messages.loginFailed"), {
          display: "toast",
          description: msg,
          autoCloseMs: 4000,
        });
      }
    }
  }, [finishLogin, handleLogout, inbSsoLogin, inbSsoV2Login, isV2, queryClient, t, token]);

  useEffect(() => {
    if (!token) {
      return;
    }

    void handleInbSsoLogin();
  }, [handleInbSsoLogin, token]);

  return <Spinner />;
}

export default InbSsoLoginPage;
