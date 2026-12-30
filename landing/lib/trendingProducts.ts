import type { SimplifiedCuratedCarousel } from "@/common/cmsEntities/landingPageEntities";

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function isPointsCarousel(carousel: SimplifiedCuratedCarousel): boolean {
  const header = normalize(carousel.header);
  const subHeader = normalize(carousel.subHeader);
  return header.includes("points") || subHeader.includes("points");
}

function hasProducts(carousel: SimplifiedCuratedCarousel): boolean {
  return (carousel.products?.length ?? 0) > 0;
}

function isActive(carousel: SimplifiedCuratedCarousel): boolean {
  return carousel.isActive !== false;
}

function isTrendingNamedCarousel(carousel: SimplifiedCuratedCarousel): boolean {
  const header = normalize(carousel.header);
  const subHeader = normalize(carousel.subHeader);
  const buttonName = normalize(carousel.buttonName);
  const buttonLink = normalize(carousel.buttonLink);
  const dealText = normalize(carousel.dealText);

  return [header, subHeader, buttonName, buttonLink, dealText].some(
    (value) => value.includes("trending") || value.includes("trend")
  );
}

function isFeaturedVouchersCarousel(carousel: SimplifiedCuratedCarousel): boolean {
  const header = normalize(carousel.header);
  const subHeader = normalize(carousel.subHeader);
  const buttonName = normalize(carousel.buttonName);
  const buttonLink = normalize(carousel.buttonLink);

  if (
    header.includes("curated") ||
    subHeader.includes("curated") ||
    buttonName.includes("curated") ||
    header.includes("voucher") ||
    subHeader.includes("voucher") ||
    buttonName.includes("voucher") ||
    buttonLink.includes("voucher")
  ) {
    return true;
  }

  // Avoid stealing the trending slot when a mixed carousel has one voucher.
  if (!hasProducts(carousel) || isTrendingNamedCarousel(carousel)) {
    return false;
  }

  return carousel.products.every((product) => product.productType === "digital_voucher");
}

export function getFeaturedVouchersCarousel(
  carousels?: SimplifiedCuratedCarousel[]
): SimplifiedCuratedCarousel | undefined {
  if (!carousels?.length) {
    return undefined;
  }

  const activeCarousels = carousels.filter(isActive).filter(hasProducts);
  const curatedNamed = activeCarousels.find((carousel) => {
    const header = normalize(carousel.header);
    const subHeader = normalize(carousel.subHeader);
    const buttonName = normalize(carousel.buttonName);
    const buttonLink = normalize(carousel.buttonLink);
    return (
      header.includes("curated") ||
      subHeader.includes("curated") ||
      buttonName.includes("curated") ||
      header.includes("voucher") ||
      subHeader.includes("voucher") ||
      buttonName.includes("voucher") ||
      buttonLink.includes("voucher")
    );
  });

  if (curatedNamed) {
    return curatedNamed;
  }

  return activeCarousels.find((carousel) => isFeaturedVouchersCarousel(carousel));
}

export function getTrendingProductsCarousel(
  carousels?: SimplifiedCuratedCarousel[]
): SimplifiedCuratedCarousel | undefined {
  if (!carousels?.length) {
    return undefined;
  }

  const activeCarousels = carousels.filter(isActive);
  const pointsCarousel = activeCarousels.find(
    (carousel) => isPointsCarousel(carousel) && hasProducts(carousel)
  );

  if (pointsCarousel) {
    return pointsCarousel;
  }

  const trendingNamed = activeCarousels.find(
    (carousel) => isTrendingNamedCarousel(carousel) && hasProducts(carousel)
  );

  if (trendingNamed) {
    return trendingNamed;
  }

  const nonFeatured = activeCarousels.find(
    (carousel) => hasProducts(carousel) && !isFeaturedVouchersCarousel(carousel)
  );

  if (nonFeatured) {
    return nonFeatured;
  }

  // Safe fallback: render something instead of hiding the section when CMS naming changes.
  return activeCarousels.find(hasProducts);
}
