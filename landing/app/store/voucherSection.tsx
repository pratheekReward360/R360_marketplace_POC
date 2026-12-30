"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { Carousel, CarouselContent, CarouselItem } from "@/components/ui/carousel";
import { useIsMobile } from "../../hooks/use-mobile";
import { useGetVoucherOffers } from "@/apis/cms/cmsApis";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";

const VoucherOfferSkeleton = () => (
  <div className="rounded-xl bg-muted h-[180px] sm:h-[200px] flex flex-col justify-between p-4 sm:p-6">
    <div className="space-y-3">
      <DsSkeleton
        variant="text"
        animation="wave"
        sx={{
          width: "75%",
          height: "24px",
        }}
      />
      <DsSkeleton
        variant="text"
        animation="wave"
        sx={{
          width: "50%",
          height: "16px",
        }}
      />
    </div>
    <DsSkeleton
      variant="rectangular"
      animation="wave"
      sx={{
        width: "100%",
        height: "80px",
        borderRadius: "8px",
      }}
    />
  </div>
);

const VoucherOfferCard = ({
  imageUrl,
  href,
  backgroundClass,
  imageAlt,
}: {
  imageUrl: string;
  href: string;
  backgroundClass: string;
  imageAlt: string;
}) => {
  return (
    <div className="group rounded-xl h-[150px] sm:h-[200px] relative overflow-hidden transition-all duration-300">
      {/* Background image that fills the entire card - no hover animation */}
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={imageAlt}
          fill
          className="object-contain md:object-cover"
          sizes="(max-width: 640px) 85vw, (max-width: 768px) 45vw, 33vw"
          priority
        />
      ) : (
        <div className={`w-full h-full ${backgroundClass}`} />
      )}

      {/* Redeem Now button positioned over the image */}
      <div className="absolute bottom-6 left-4 sm:bottom-10 md:left-3 z-10">
        <Link
          href={href}
          className="inline-block bg-black text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-md text-xs sm:text-sm font-medium hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
        >
          Redeem Now
        </Link>
      </div>
    </div>
  );
};

export const VouchersSection = () => {
  const { t } = useContent();
  const isMobile = useIsMobile();
  const { data: responseData, isLoading, error } = useGetVoucherOffers();

  const offers = responseData?.offers || [];
  const brandSectionMeta = responseData?.brandSectionMeta;

  // Default background colors for cards
  const backgroundColors = ["bg-blue-50", "bg-orange-50", "bg-pink-50"];

  const offerCards = offers.map((offer, index) => ({
    id: offer.id,
    imageUrl: offer.imageUrl,
    href: offer.imageLink || "/vouchers",
    backgroundClass: backgroundColors[index % backgroundColors.length],
  }));

  // Get dynamic header, subheader, and button from API
  const sectionHeader = brandSectionMeta?.tileHeader || t("store", "voucherSection.title");
  const sectionSubHeader = brandSectionMeta?.tileSubHeader;
  const buttonName = brandSectionMeta?.buttonName;
  const buttonLink = brandSectionMeta?.buttonLink;

  return (
    <section className="w-full px-4 sm:px-0">
      <div className="flex items-center justify-between mb-4 sm:mb-6">
        {isLoading ? (
          <>
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{
                width: { xs: "200px", md: "250px" },
                height: { xs: "28px", md: "32px" },
              }}
            />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: { xs: "80px", sm: "100px" },
                height: { xs: "32px", sm: "36px" },
                borderRadius: "6px",
              }}
            />
          </>
        ) : (
          <>
            <div className="flex flex-col">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-black leading-tight">
                {sectionHeader}
              </h2>
              {sectionSubHeader && (
                <p className="text-sm text-muted-foreground mt-1">{sectionSubHeader}</p>
              )}
            </div>
            {buttonName && buttonLink && (
              <Link
                href={buttonLink}
                className="h-8 px-3 border border-[#E2E2E2] rounded-sm md:rounded-lg md:h-9 md:px-4 text-[#97144D] bg-[#F9F9F9] text-sm md:text-base hover:bg-gray-100 whitespace-nowrap flex items-center"
              >
                {buttonName}
              </Link>
            )}
          </>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <VoucherOfferSkeleton key={index} />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-muted-foreground">
          {t("store", "voucherSection.unableToLoad")}
        </div>
      ) : offerCards.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-muted-foreground">
          {t("store", "voucherSection.noVoucherOffers")}
        </div>
      ) : isMobile ? (
        <Carousel className="w-full">
          <CarouselContent className="-ml-2 md:-ml-4">
            {offerCards.map((offer) => (
              <CarouselItem key={offer.id} className="pl-2 md:pl-4 basis-[85%]">
                <VoucherOfferCard
                  imageUrl={offer.imageUrl}
                  href={offer.href}
                  backgroundClass={offer.backgroundClass}
                  imageAlt={t("store", "voucherSection.imageAlt")}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {offerCards.map((offer) => (
            <VoucherOfferCard
              key={offer.id}
              imageUrl={offer.imageUrl}
              href={offer.href}
              backgroundClass={offer.backgroundClass}
              imageAlt={t("store", "voucherSection.imageAlt")}
            />
          ))}
        </div>
      )}
    </section>
  );
};
