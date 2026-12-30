import { useAuthStore } from "@/app/(login)/authStore";
import {
  AuthData,
  clearAuthCookie,
  getAuthCookie,
  saveAuthCookie,
} from "@/app/(login)/authActions";
import { useCallback, useRef } from "react";
import { useGetProfileSummary, verifyProfileSummarySession } from "@/apis/lms/profileApis";
import { isAuthRejection } from "@/apis/lms/lmsResponse";
import { ProfileSummary } from "@/apis/lms/entities";
import {
  beginLoginTransition,
  endLoginTransition,
  isLoginTransitionActive,
} from "@/app/(login)/loginTransition";
import { clearClientSession } from "@/app/(login)/sessionCleanup";
import { toast } from "@/lib/toast";
import { useQueryClient } from "@tanstack/react-query";
import { getLmsAxiosClient } from "@/apis/lms/axiosClient";
import { resolveTabId } from "@/apis/lms/tabId";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useContent } from "@/Provider/ContentProvider";
import { getCartItemsCountQueryKey } from "@/apis/lms/cartApis";
import { useSyncProfileCurrency } from "@/hooks/useSyncProfileCurrency";
import { amsIdentify, amsReset } from "@/lib/analytics/ams";
import {
  clearAnalyticsUserContext,
  setAnalyticsUserContextFromProfile,
} from "@/lib/analytics/userContext";
import { properPath } from "@/lib/pathUtils";
import { useClientConfigs } from "@/lib/useClientConfig";

const SESSION_EXPIRED_TOAST_ID = "session-expired";

const LOGOUT_COOLDOWN_MS = 3000;

let logoutPromise: Promise<void> | null = null;
let lastLogoutAt = 0;
let sessionExpiredNotified = false;

const privateRoutes = new Set([
  "/cart",
  "/wishlist",
  "/order-history",
  "/points-summary",
  "/payment",
  "/confirm-order",
]);

async function logoutFromLms() {
  const axios = getLmsAxiosClient();
  await axios.post(`/logout`);
}

function encodePath(pathname: string, searchParams: URLSearchParams) {
  const combined = `${pathname}?${searchParams.toString()}`;

  return btoa(combined);
}

export function decodePath(encoded: string): string {
  try {
    return atob(encoded);
  } catch {
    return "";
  }
}

export function encodeRedirectUrl() {
  const origin = window.location.origin;
  const loginPath = properPath("/home");
  const redirectUrl = `${origin}${loginPath}`;

  return btoa(redirectUrl);
}

export function useAuthHelper() {
  const { t } = useContent();
  const { login, logout, setIsLoggingIn } = useAuthStore();
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: configs } = useClientConfigs();

  const handleLoginButton = () => {
    if (!configs?.OAUTH_LOGIN_URL) {
      toast.info("Sign in is not connected in this demo", { display: "toast", autoCloseMs: 4000 });
      return;
    }
    setIsLoggingIn(true);
    const redirectURL = encodeRedirectUrl();
    const state = encodePath(pathname, searchParams);
    const loginUrl = configs?.OAUTH_LOGIN_URL;
    const clientId = configs?.OAUTH_CLIENT_ID;

    window.location.href =
      loginUrl +
      `?clientId=${clientId}&redirectURL=${redirectURL}&state=${encodeURIComponent(state)}`;
  };

  const handleLogout = useCallback(
    async (options?: { sessionExpired?: boolean; loginFailed?: boolean }) => {
      if (logoutPromise) {
        return logoutPromise;
      }

      const sinceLastLogout = Date.now() - lastLogoutAt;
      if (sinceLastLogout < LOGOUT_COOLDOWN_MS) {
        return;
      }

      const doLogout = async () => {
        if (options?.loginFailed) {
          toast.error(
            t("login", "messages.loginFailedContactSupport") ||
              "Login failed. Please contact the customer support",
            {
              id: SESSION_EXPIRED_TOAST_ID,
              display: "toast",
              autoCloseMs: 4000,
            }
          );
        } else if (options?.sessionExpired && !sessionExpiredNotified) {
          sessionExpiredNotified = true;
          toast.error(t("login", "sessionExpired.title") || "Session expired", {
            description: t("login", "sessionExpired.description"),
            id: SESSION_EXPIRED_TOAST_ID,
            autoCloseMs: 4000,
          });
        }

        try {
          if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: "LOGOUT" });
          }
        } catch {}

        try {
          await logoutFromLms();
        } catch {}

        try {
          await clearAuthCookie();
        } catch {}

        await clearClientSession();

        amsReset();
        clearAnalyticsUserContext();
        logout();
        queryClient.clear();

        router.replace("/");
      };

      logoutPromise = doLogout();
      try {
        await logoutPromise;
      } finally {
        logoutPromise = null;
        lastLogoutAt = Date.now();
      }
    },
    [logout, queryClient, router, t]
  );

  const handleLoginSuccess = useCallback(
    async (state: string) => {
      setIsLoggingIn(true);
      beginLoginTransition();

      try {
        try {
          await saveAuthCookie();
        } catch {
          // Cookie write is best-effort; session probe below is authoritative.
        }

        try {
          await verifyProfileSummarySession(queryClient);
        } catch {
          await handleLogout({ loginFailed: true });
          return;
        }

        sessionExpiredNotified = false;
        login();
      } finally {
        endLoginTransition();
      }

      void queryClient.invalidateQueries({ queryKey: getCartItemsCountQueryKey() });

      const path = decodePath(state || "") || "/";
      router.replace(path);
    },
    [handleLogout, login, queryClient, router, setIsLoggingIn]
  );

  return {
    handleLogin: handleLoginButton,
    handleLoginSuccess,
    handleLogout,
  };
}

export function usePersistLogin() {
  const { login, setIsLoggingIn, isIbSsoLogin, isInMobileApp } = useAuthStore();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const didIdentifyRef = useRef(false);

  const { handleLogout } = useAuthHelper();

  const { data: profileSummary } = useGetProfileSummary();
  useSyncProfileCurrency(profileSummary);

  const identifyOnce = useCallback((profile: ProfileSummary) => {
    setAnalyticsUserContextFromProfile(profile);

    if (didIdentifyRef.current || !profile.programCustomerId) return;
    didIdentifyRef.current = true;

    amsIdentify(profile.programCustomerId, {
      canSeePoints: profile.ifCustomerCanSeePoints,
      canSeeMiles: profile.ifCustomerCanSeeMiles,
      email: profile.personalInfo.email,
      phone: profile.personalInfo.phoneNumber || undefined,
      firstName: profile.personalInfo.firstName,
      lastName: profile.personalInfo.lastName || undefined,
    });
  }, []);

  const persistLogin = useCallback(async () => {
    if (isLoginTransitionActive()) {
      return;
    }

    if (pathname.startsWith("/login/")) {
      return;
    }

    const isOAuthCallback = searchParams?.has("code") && searchParams?.has("state");
    if (pathname === "/home" && isOAuthCallback) {
      return;
    }

    const isChannelSso = isIbSsoLogin || isInMobileApp;
    if (isChannelSso && !pathname.startsWith("/login/") && !window.name) {
      resolveTabId();
    }

    let auth: AuthData | null = null;
    try {
      auth = await getAuthCookie();
    } catch {
      setIsLoggingIn(false);
      return;
    }

    if (!auth) {
      if (privateRoutes.has(pathname)) {
        void handleLogout({ sessionExpired: true });
      }

      setIsLoggingIn(false);
      return;
    }

    beginLoginTransition();
    try {
      const profile = await verifyProfileSummarySession(queryClient);

      sessionExpiredNotified = false;
      login();
      identifyOnce(profile);
      void queryClient.invalidateQueries({ queryKey: getCartItemsCountQueryKey() });
    } catch (err) {
      if (isAuthRejection(err)) {
        void handleLogout({ sessionExpired: true });
      } else {
        setIsLoggingIn(false);
      }
    } finally {
      endLoginTransition();
    }
  }, [
    handleLogout,
    identifyOnce,
    isIbSsoLogin,
    isInMobileApp,
    login,
    pathname,
    queryClient,
    searchParams,
    setIsLoggingIn,
  ]);

  return { persistLogin };
}
