"use client";

import { useRouter } from "next/navigation";
import Image from "@/components/ImageWithFallback";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/typography";
import { useContent } from "@/Provider/ContentProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { useEffect, useState } from "react";
import { handleError, getErrorType, ErrorType } from "@/lib/errorHandler";
import { properPath } from "@/lib/pathUtils";
import { toast } from "@/lib/toast";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useContent();
  const router = useRouter();
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{
    type: ErrorType;
    message: string;
    shouldShowDetailsToUser?: boolean;
  } | null>(null);

  const errorType = getErrorType(error);
  const causeType = error.cause != null ? getErrorType(error.cause) : null;
  const isAuthError =
    errorType.type === ErrorType.UNAUTHORIZED ||
    errorType.type === ErrorType.FORBIDDEN ||
    (causeType != null &&
      (causeType.type === ErrorType.UNAUTHORIZED || causeType.type === ErrorType.FORBIDDEN));

  // Session expired / unauthorized: redirect to home with login toast instead of showing error page
  useEffect(() => {
    if (isAuthError) {
      toast.error(t("login", "sessionExpired.title"), {
        description: t("login", "sessionExpired.description"),
        id: "session-expired",
        autoCloseMs: 4000,
      });
      router.replace("/");
      return;
    }
  }, [isAuthError, router, t]);

  useEffect(() => {
    setMounted(true);

    // Log and categorize the error
    handleError(error, {
      page: typeof window !== "undefined" ? window.location.pathname : undefined,
      digest: error.digest,
    }).then((info) => {
      setErrorInfo({
        type: info.type,
        message: info.message,
        shouldShowDetailsToUser: info.shouldShowDetailsToUser,
      });
    });
  }, [error]);

  const handleContinueShopping = () => {
    const referrer = document.referrer;
    const currentOrigin = window.location.origin;
    if (referrer && referrer.startsWith(currentOrigin) && referrer !== window.location.href) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const handleRetry = () => {
    reset();
  };

  // For auth errors, show minimal UI while redirecting (avoids flashing full error page)
  if (isAuthError) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Typography as="p" size="base" color="muted">
          {t("error", "redirecting") || "Redirecting…"}
        </Typography>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <main className="page-main-container flex flex-col items-center justify-center min-h-[60vh] py-8 md:py-16">
        <div className="mb-8 md:mb-12 flex items-center justify-center">
          <div className="relative w-[200px] h-[200px] md:w-[280px] md:h-[280px] flex items-center justify-center">
            <Image
              src={properPath("/assets/error-illustration.png")}
              alt={t("error", "imageAlt")}
              width={280}
              height={280}
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        <Typography
          as="h1"
          size="3xl"
          weight="bold"
          color="black"
          align="center"
          className="mb-4 md:mb-6"
        >
          {t("error", "title")}
        </Typography>

        <Typography
          as="p"
          size="base"
          weight="normal"
          color="muted"
          align="center"
          className="mb-8 md:mb-12 max-w-md px-4"
        >
          {mounted && isMobile ? t("error", "description") : t("error", "descriptionWeb")}
        </Typography>

        <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
          <Button onClick={handleRetry} variant="outline" size="default" className="px-8">
            {t("error", "tryAgain")}
          </Button>
          <Button
            onClick={handleContinueShopping}
            variant="default"
            size="default"
            className="px-8"
          >
            {t("error", "continueShopping")}
          </Button>
        </div>

        {errorInfo?.shouldShowDetailsToUser && errorInfo && (
          <div className="mt-8 p-4 bg-gray-100 rounded-lg max-w-2xl w-full">
            <Typography as="p" size="sm" weight="semibold" className="mb-2">
              Error Details:
            </Typography>
            <Typography as="p" size="xs" color="muted" className="mb-2">
              Type: {errorInfo.type}
            </Typography>
            <Typography as="p" size="xs" color="muted" className="mb-2">
              Message: {errorInfo.message}
            </Typography>
            {error.digest && (
              <Typography as="p" size="xs" color="muted">
                Digest: {error.digest}
              </Typography>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
