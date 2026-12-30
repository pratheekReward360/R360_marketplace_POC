import type {
  ProcessedLandingPageData,
  SimplifiedBannerCarousel,
} from "@/common/cmsEntities/landingPageEntities";
import { BANNER_TYPES } from "@/lib/bannerConstants";

export function getPointsBanner(
  landingPageData?: ProcessedLandingPageData
): SimplifiedBannerCarousel | undefined {
  return landingPageData?.bannerComponents?.find((component) => {
    const name = component.name?.toLowerCase();
    const sideText = component.sideText?.toLowerCase();
    return name === BANNER_TYPES.POINTS_BANNER || sideText === BANNER_TYPES.POINTS_BANNER;
  });
}

export function getCarouselBanner(
  landingPageData?: ProcessedLandingPageData
): SimplifiedBannerCarousel | undefined {
  return landingPageData?.bannerComponents?.find((banner) =>
    banner.sideText?.toLowerCase().includes(BANNER_TYPES.CAROUSEL_BANNER)
  );
}

export function getPointsBannerImageUrls(pointsBanner?: SimplifiedBannerCarousel): {
  desktopBannerSrc?: string;
  mobileBannerSrc?: string;
} {
  const desktopBannerSrc = pointsBanner?.imageUrl;
  const mobileBannerCandidate = pointsBanner?.mobileImageUrl ?? pointsBanner?.galleryImages?.[0];
  const mobileBannerSrc = mobileBannerCandidate;

  return { desktopBannerSrc, mobileBannerSrc };
}
