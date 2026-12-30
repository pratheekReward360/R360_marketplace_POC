"use client";
import { useCallback, useMemo, useState, type MouseEvent } from "react";
import Image from "@/components/ImageWithFallback";
import { useRouter } from "next/navigation";
import { RiArrowRightSLine } from "@remixicon/react";
import type { Swiper as SwiperInstance } from "swiper";

import { DsCarousel, DsBox, DsSkeleton } from "@am92/react-design-system";
import { useGetLandingPageData } from "@/apis/cms/cmsApis";
import { getCarouselBanner } from "@/lib/landingPageBanner";
import { useLandingPageInitialData } from "@/Provider/LandingPageInitialDataProvider";

type BannerSlide = {
  id: number;
  heading: string;
  subHeading: string;
  desktopImage: string;
  mobileImage: string;
  buttonText: string;
  redirectLink: string;
};

function mapCarouselBannerToSlides(
  carouselBanner: ReturnType<typeof getCarouselBanner>
): BannerSlide[] {
  if (!carouselBanner?.banners?.length) {
    return [];
  }

  return carouselBanner.banners.map((banner) => ({
    id: banner.id,
    heading: banner.header || banner.name || "",
    subHeading: banner.subHeader || "",
    desktopImage: banner.imageUrl || "",
    mobileImage: banner.mobileImageUrl || banner.imageUrl || "",
    buttonText: banner.buttonText || "",
    redirectLink: banner.sideText || banner.buttonLink || "/store",
  }));
}

function BannerSlideImages({ banner, priority }: { banner: BannerSlide; priority: boolean }) {
  return (
    <>
      {banner.desktopImage && (
        <div className="relative hidden md:block w-full h-[360px] overflow-hidden rounded-xl">
          <Image
            src={banner.desktopImage}
            alt={banner.heading}
            fill
            priority={priority}
            fetchPriority={priority ? "high" : "low"}
            loading={priority ? "eager" : "lazy"}
            sizes="1200px"
            className="rounded-xl object-contain"
          />
        </div>
      )}
      {banner.mobileImage && (
        <div className="relative block md:hidden w-full aspect-[2/1] overflow-hidden rounded-xl bg-[#F4F4F4]">
          <Image
            src={banner.mobileImage}
            alt=""
            aria-hidden
            fill
            loading="lazy"
            sizes="100vw"
            className="pointer-events-none scale-110 object-cover blur-2xl brightness-95"
          />
          <Image
            src={banner.mobileImage}
            alt={banner.heading}
            fill
            priority={priority}
            fetchPriority={priority ? "high" : "low"}
            loading={priority ? "eager" : "lazy"}
            sizes="100vw"
            className="relative z-10 object-fit"
          />
        </div>
      )}
    </>
  );
}

const JoinOurProgram = () => {
  const router = useRouter();
  const [isCarouselReady, setIsCarouselReady] = useState(false);
  const [swiperInstance, setSwiperInstance] = useState<SwiperInstance | null>(null);
  const { data: landingPageData, isLoading } = useGetLandingPageData();
  const landingPageInitialData = useLandingPageInitialData();
  const resolvedLandingPageData = landingPageData ?? landingPageInitialData;

  const carouselBanner = useMemo(
    () => getCarouselBanner(resolvedLandingPageData),
    [resolvedLandingPageData]
  );
  const bannerData = useMemo(() => mapCarouselBannerToSlides(carouselBanner), [carouselBanner]);
  const isBannerDataLoading = isLoading && !resolvedLandingPageData;
  const firstBanner = bannerData[0];
  const hasMultipleBanners = bannerData.length > 1;

  const handleBannerNavigation = (url: string) => {
    if (/^https?:\/\//i.test(url)) {
      window.location.href = url;
      return;
    }

    router.push(url);
  };

  const handlePrevBanner = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      swiperInstance?.slidePrev();
    },
    [swiperInstance]
  );

  const handleNextBanner = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      swiperInstance?.slideNext();
    },
    [swiperInstance]
  );

  const renderSlide = (banner: BannerSlide, index: number) => (
    <DsBox
      key={banner.id}
      sx={{
        position: "relative",
        width: "100%",
        maxWidth: "1200px",
        mx: "auto",
        overflow: "hidden",
        borderRadius: "12px",
        cursor: "pointer",
      }}
      role="link"
      tabIndex={0}
      aria-label={`Navigate to ${banner.heading || "program section"}`}
      onClick={() => handleBannerNavigation(banner.redirectLink)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleBannerNavigation(banner.redirectLink);
        }
      }}
    >
      {(banner.desktopImage || banner.mobileImage) && (
        <BannerSlideImages banner={banner} priority={false} />
      )}
    </DsBox>
  );

  return (
    <section className="w-full join-our-program-carousel">
      {isBannerDataLoading ? (
        <>
          <div className="relative mx-auto w-full max-w-[1200px] aspect-[2/1] md:aspect-auto md:h-[360px] overflow-hidden rounded-xl">
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{
                width: "100%",
                height: "100%",
                borderRadius: "12px",
              }}
            />
          </div>
          <div className="mt-4 flex w-full justify-center">
            <div className="flex gap-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <DsSkeleton
                  key={index}
                  variant="circular"
                  animation="wave"
                  sx={{
                    width: { xs: "8px", md: "12px" },
                    height: { xs: "8px", md: "12px" },
                  }}
                />
              ))}
            </div>
          </div>
        </>
      ) : firstBanner ? (
        <>
          {bannerData.length === 1 ? (
            <DsBox
              sx={{
                width: "100%",
                maxWidth: "1200px",
                mx: "auto",
              }}
            >
              {renderSlide(firstBanner, 0)}
            </DsBox>
          ) : (
            <div className="relative mx-auto w-full max-w-[1200px]">
              {!isCarouselReady && (
                <div
                  className="w-full"
                  role="link"
                  tabIndex={0}
                  aria-label={`Navigate to ${firstBanner.heading || "program section"}`}
                  onClick={() => handleBannerNavigation(firstBanner.redirectLink)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleBannerNavigation(firstBanner.redirectLink);
                    }
                  }}
                >
                  <BannerSlideImages banner={firstBanner} priority={false} />
                </div>
              )}
              <div
                className={isCarouselReady ? "w-full" : "sr-only"}
                aria-hidden={!isCarouselReady}
              >
                <DsBox
                  sx={{
                    width: "100%",
                    maxWidth: "1200px",
                    mx: "auto",
                  }}
                >
                  <DsCarousel
                    aria-label="Program offers carousel"
                    autoplay={{
                      delay: 5000,
                      disableOnInteraction: false,
                      pauseOnMouseEnter: true,
                    }}
                    pagination={{
                      mode: "external",
                      clickable: true,
                    }}
                    loop={true}
                    speed={500}
                    navigation={false}
                    onSwiper={(swiper: SwiperInstance) => {
                      setSwiperInstance(swiper);
                      setIsCarouselReady(true);
                    }}
                  >
                    {bannerData.map((banner, index) => renderSlide(banner, index))}
                  </DsCarousel>
                </DsBox>
              </div>
              {hasMultipleBanners && isCarouselReady ? (
                <>
                  <button
                    type="button"
                    onClick={handlePrevBanner}
                    aria-label="Previous banner"
                    className="hidden md:flex absolute left-3 top-[180px] -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
                  >
                    <RiArrowRightSLine className="h-5 w-5 rotate-180" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextBanner}
                    aria-label="Next banner"
                    className="hidden md:flex absolute right-3 top-[180px] -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white text-[#1F1F1F] shadow-[0px_4px_10px_0px_rgba(0,0,0,0.14)]"
                  >
                    <RiArrowRightSLine className="h-5 w-5" />
                  </button>
                </>
              ) : null}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
};

export default JoinOurProgram;
