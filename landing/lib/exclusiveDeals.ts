import type { SimplifiedCuratedCarousel } from "@/common/cmsEntities/landingPageEntities";

function isActive(carousel: SimplifiedCuratedCarousel): boolean {
  return carousel.isActive !== false;
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function hasDealsRouteLink(carousel: SimplifiedCuratedCarousel): boolean {
  const buttonLink = normalize(carousel.buttonLink);
  return buttonLink.includes("/deals");
}

function hasDealsSignal(carousel: SimplifiedCuratedCarousel): boolean {
  const header = normalize(carousel.header);
  const subHeader = normalize(carousel.subHeader);
  const buttonName = normalize(carousel.buttonName);
  const buttonLink = normalize(carousel.buttonLink);
  const dealText = normalize(carousel.dealText);

  return (
    header.includes("deal") ||
    subHeader.includes("deal") ||
    buttonName.includes("deal") ||
    buttonLink.includes("deal") ||
    dealText.includes("deal")
  );
}

function hasDisplayText(carousel: SimplifiedCuratedCarousel): boolean {
  return normalize(carousel.header).length > 0 || normalize(carousel.subHeader).length > 0;
}

/**
 * Picks the curated carousel used by the Exclusive Deals section.
 *
 * Matching priority:
 * 1) explicit deals route link (stable when titles change in CMS)
 * 2) any deals signal from content/link/button fields
 * 3) fallback: active text-only tile (no products) to keep section title/subtitle editable from CMS
 */
export function getExclusiveDealsCarousel(
  carousels?: SimplifiedCuratedCarousel[]
): SimplifiedCuratedCarousel | undefined {
  if (!carousels?.length) {
    return undefined;
  }

  const activeCarousels = carousels.filter(isActive);

  const routeMatch = activeCarousels.find(hasDealsRouteLink);
  if (routeMatch) return routeMatch;

  const dealsSignalMatch = activeCarousels.find(hasDealsSignal);
  if (dealsSignalMatch) return dealsSignalMatch;

  return activeCarousels.find(
    (carousel) => carousel.products.length === 0 && hasDisplayText(carousel)
  );
}
