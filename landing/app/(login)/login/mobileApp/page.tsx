"use client";

import { ReactElement, useCallback, useEffect, useMemo } from "react";
import { useContent } from "@/Provider/ContentProvider";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Spinner from "@/components/Spinner";
import { getSsoPayload } from "@/app/(login)/ssoActions";
import { toast } from "@/lib/toast";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { MOBILE_SSO_KEY_PREFIX } from "@/app/(login)/constants";
import { useMobileLogin, type MobileLoginParams } from "@/apis/lms/mobileLoginApis";
import { useInbSsoLogin } from "@/apis/lms/inbSsoApis";
import { prepareFreshChannelSession } from "@/app/(login)/sessionCleanup";
import { isEdgeComPartner, toInbSsoEdgeComParams } from "@/app/(login)/ssoPartners";
import { AxiosError } from "axios";
import { LmsErrorResponse } from "@/apis/lms/entities";
import { useAuthStore } from "@/app/(login)/authStore";

const startedSsoTokens = new Set<string>();

function MobileLoginPage(): ReactElement {
  const { t } = useContent();
  const queryClient = useQueryClient();

  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") || "", [searchParams]);

  const { setIsInMobileApp } = useAuthStore();
  const { mutateAsync: mobileLogin } = useMobileLogin();
  const { mutateAsync: inbSsoLogin } = useInbSsoLogin();
  const { handleLoginSuccess, handleLogout } = useAuthHelper();

  const handleMobileLogin = useCallback(async () => {
    if (!token) {
      return;
    }

    if (startedSsoTokens.has(token)) {
      return;
    }
    startedSsoTokens.add(token);

    try {
      const payload = (await getSsoPayload(MOBILE_SSO_KEY_PREFIX, token)) as
        | MobileLoginParams
        | undefined;
      if (!payload?.params) {
        throw new Error("Invalid or expired token");
      }

      const params = payload.params as Record<string, unknown>;
      const edgeComReturn = isEdgeComPartner(params);

      await prepareFreshChannelSession({
        reason: edgeComReturn ? "mb-edgecom-return" : "mb-sso",
        queryClient,
      });
      setIsInMobileApp(true);

      if (edgeComReturn) {
        await inbSsoLogin({
          headers: payload.headers,
          params: toInbSsoEdgeComParams(params),
        });
      } else {
        await mobileLogin(payload);
      }

      await handleLoginSuccess("");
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
  }, [
    handleLoginSuccess,
    handleLogout,
    inbSsoLogin,
    mobileLogin,
    queryClient,
    setIsInMobileApp,
    t,
    token,
  ]);

  useEffect(() => {
    if (!token) {
      return;
    }

    void handleMobileLogin();
  }, [handleMobileLogin, token]);

  return <Spinner />;
}

export default MobileLoginPage;
