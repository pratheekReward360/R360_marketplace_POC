"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { usePersistLogin } from "@/app/(login)/authHelper";
import { useAuthStore } from "@/app/(login)/authStore";
import { useGetProfileSummary } from "@/apis/lms/profileApis";
import { useIdleSessionLogout } from "@/hooks/useIdleSessionLogout";
import { useIbSsoSessionWatch } from "@/hooks/useIbSsoSessionWatch";
import Spinner from "@/components/Spinner";

const AUTH_HANDSHAKE_TIMEOUT_MS = 15000;

function isAuthFlowPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/home" || pathname.startsWith("/login/");
}

export default function AuthReadyGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isLoggingIn, isLoggedIn } = useAuthStore();
  const { persistLogin } = usePersistLogin();

  useIbSsoSessionWatch();
  useIdleSessionLogout();

  useEffect(() => {
    if (isLoggedIn) {
      return;
    }

    void persistLogin();
  }, [isLoggedIn, persistLogin]);

  const {
    data: profileSummary,
    isLoading: isLoadingProfile,
    isError: isProfileError,
  } = useGetProfileSummary();

  const isWaitingForProfile = isLoggedIn && !profileSummary && isLoadingProfile && !isProfileError;
  const isHandshakePending = isLoggingIn || isWaitingForProfile;

  const [hasHandshakeTimedOut, setHasHandshakeTimedOut] = useState(false);

  useEffect(() => {
    if (!isHandshakePending) {
      setHasHandshakeTimedOut(false);
      return;
    }

    const timer = setTimeout(() => setHasHandshakeTimedOut(true), AUTH_HANDSHAKE_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [isHandshakePending]);

  const shouldBlockContent =
    !isAuthFlowPath(pathname) && isHandshakePending && !hasHandshakeTimedOut;

  if (shouldBlockContent) {
    return <Spinner />;
  }

  return <>{children}</>;
}
