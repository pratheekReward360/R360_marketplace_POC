"use client";

import { ReactElement, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { exchangeAuthCode } from "@/apis/lms/profileApis";
import useAxios from "@/apis/lms/useAxios";
import { ProfileSummary } from "@/apis/lms/entities";
import Spinner from "@/components/Spinner";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { toast } from "@/lib/toast";
import { useContent } from "@/Provider/ContentProvider";
import { useSyncProfileCurrency } from "@/hooks/useSyncProfileCurrency";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { amsIdentify } from "@/lib/analytics/ams";
import { setAnalyticsUserContextFromProfile } from "@/lib/analytics/userContext";
import { useAuthStore } from "@/app/(login)/authStore";

function LoginPage(): ReactElement {
  const { t } = useContent();
  const router = useRouter();
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { handleLoginSuccess } = useAuthHelper();
  const { setCustomerCanSee } = useActiveCurrency();
  const { setIsLoggingIn } = useAuthStore();
  const startedRef = useRef(false);
  const [profile, setProfile] = useState<ProfileSummary>();

  const searchParams = useSearchParams();
  const { code, state } = useMemo(() => {
    const code = searchParams.get("code") || "";
    const state = searchParams.get("state") || "";

    return { code, state };
  }, [searchParams]);

  useSyncProfileCurrency(profile);

  useEffect(
    function completeOAuthLogin() {
      if (!code || !state) {
        router.replace("/");
        return;
      }

      if (startedRef.current) return;
      startedRef.current = true;

      setIsLoggingIn(true);

      void (async () => {
        try {
          const summary = await exchangeAuthCode(axios, queryClient, { code, state });

          setProfile(summary);
          setCustomerCanSee(summary.ifCustomerCanSeePoints, summary.ifCustomerCanSeeMiles);

          amsIdentify(summary.programCustomerId, {
            canSeePoints: summary.ifCustomerCanSeePoints,
            canSeeMiles: summary.ifCustomerCanSeeMiles,
            email: summary.personalInfo.email,
            phone: summary.personalInfo.phoneNumber || undefined,
            firstName: summary.personalInfo.firstName,
            lastName: summary.personalInfo.lastName || undefined,
          });

          setAnalyticsUserContextFromProfile(summary);

          await handleLoginSuccess(state);
        } catch (error) {
          if ((error as { _isToastShown?: boolean })?._isToastShown) return;

          toast.error(t("login", "messages.loginFailed"), {
            display: "toast",
            description: t("login", "messages.loginFailedDescription"),
            autoCloseMs: 4000,
          });

          setIsLoggingIn(false);
          router.replace("/");
        }
      })();
    },
    [
      axios,
      code,
      handleLoginSuccess,
      queryClient,
      router,
      setCustomerCanSee,
      setIsLoggingIn,
      state,
      t,
    ]
  );

  return <Spinner />;
}

export default LoginPage;
