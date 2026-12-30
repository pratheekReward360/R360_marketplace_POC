"use client";

import { useRouter } from "next/navigation";
import Image from "@/components/ImageWithFallback";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/typography";
import { useContent } from "@/Provider/ContentProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { useEffect, useState } from "react";
import { properPath } from "@/lib/pathUtils";

export interface ApiErrorViewProps {
  onRetry?: () => void;
  title?: string;
  description?: string;
  continueHref?: string;
  continueLabel?: string;
  className?: string;
}

export default function ApiErrorView({
  onRetry,
  title,
  description,
  continueHref = "/",
  continueLabel,
  className,
}: ApiErrorViewProps) {
  const { t } = useContent();
  const router = useRouter();
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const displayTitle = title ?? t("error", "title");
  const displayDescription =
    description ?? (mounted && isMobile ? t("error", "description") : t("error", "descriptionWeb"));
  const displayContinueLabel = continueLabel ?? t("error", "continueShopping");

  const handleContinue = () => {
    router.push(continueHref);
  };

  return (
    <div className={className ?? "min-h-[60vh] bg-white"}>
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
          {displayTitle}
        </Typography>

        <Typography
          as="p"
          size="base"
          weight="normal"
          color="muted"
          align="center"
          className="mb-8 md:mb-12 max-w-md px-4"
        >
          {displayDescription}
        </Typography>

        <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
          {onRetry ? (
            <Button onClick={onRetry} variant="outline" size="default" className="px-8">
              {t("error", "tryAgain")}
            </Button>
          ) : null}
          <Button onClick={handleContinue} variant="default" size="default" className="px-8">
            {displayContinueLabel}
          </Button>
        </div>
      </main>
    </div>
  );
}
