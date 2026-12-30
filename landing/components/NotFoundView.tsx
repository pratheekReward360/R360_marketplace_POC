"use client";

import { useRouter } from "next/navigation";
import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Typography } from "@/components/typography";
import { useContent } from "@/Provider/ContentProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { useEffect, useState } from "react";
import { properPath } from "@/lib/pathUtils";

export interface NotFoundViewProps {
  title?: string;
  description?: string;
  listingHref?: string;
  listingLabel?: string;
}

export default function NotFoundView({
  title,
  description,
  listingHref,
  listingLabel,
}: NotFoundViewProps) {
  const { t } = useContent();
  const router = useRouter();
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const displayTitle = title ?? t("not-found", "title");
  const displayDescription =
    description ??
    (mounted && isMobile ? t("not-found", "description") : t("not-found", "descriptionWeb"));
  const buttonLabel = listingLabel ?? t("not-found", "continueShopping");

  const handleContinueShopping = () => {
    if (listingHref) {
      router.push(listingHref);
      return;
    }
    const referrer = document.referrer;
    const currentOrigin = window.location.origin;
    if (referrer && referrer.startsWith(currentOrigin) && referrer !== window.location.href) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <main className="page-main-container flex flex-col items-center justify-center min-h-[60vh] py-8 md:py-16">
        <div className="mb-8 md:mb-12 flex items-center justify-center">
          <div className="relative w-[200px] h-[200px] md:w-[280px] md:h-[280px] flex items-center justify-center">
            <Image
              src={properPath("/assets/404-illustrations.png")}
              alt={t("not-found", "imageAlt")}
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

        {listingHref ? (
          <Link href={listingHref}>
            <Button variant="default" size="default" className="px-8">
              {buttonLabel}
            </Button>
          </Link>
        ) : (
          <Button
            onClick={handleContinueShopping}
            variant="default"
            size="default"
            className="px-8"
          >
            {buttonLabel}
          </Button>
        )}
      </main>
    </div>
  );
}
