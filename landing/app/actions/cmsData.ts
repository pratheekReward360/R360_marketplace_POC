"use server";

import {
  getContactUsContent,
  getDealDetails,
  getDealStoreCarousels,
  getExclusiveDeals,
  getFaqDocs,
  getHandpickedCarouselSimplified,
  getLandingPageData,
  getPrivacyPolicyContent,
  getProductCategories,
  getProductDetails,
  getProductFilters,
  getProducts,
  getRewardHomeProductCategories,
  getRewardsHomeData,
  getTermsAndConditionsContent,
  getVoucherPageContent,
  getVoucherProductDetails,
} from "@/app/api/cms/cmsService";
import { getWebsiteConfigs } from "@/app/api/cms/website-configs/websiteConfigsService";
import { mediaUrl, toCmsAbsoluteUrl } from "@/lib/cms/strapiAdapter";
import { serverConfig } from "@/lib/serverConfig";
import { isDemoMode } from "@/lib/demoMode";
import { demoExclusiveDeals, demoLandingPageData } from "@/common/demo/landingPageDemo";
import { ProductType, type ProductListingFilters } from "@/common/cmsEntities/productEntities";

/**
 * Server-only CMS data access. Called from the browser via Server Actions so
 * raw `/api/cms/*` JSON never appears in the Network tab.
 */

export async function cmsGetProductCategories(productType: ProductType) {
  if (productType === ProductType.digital_voucher) {
    const response = await getProductCategories(productType);
    return response.data;
  }
  const response = await getRewardHomeProductCategories();
  return response.data;
}

export async function cmsGetAvailableProductFilters(categorySlug: string) {
  return getProductFilters(categorySlug);
}

export async function cmsGetProducts(filters: ProductListingFilters) {
  const hasListingScope = Boolean(
    filters.query ||
      filters.categorySlug ||
      (filters.productIds && filters.productIds.length > 0) ||
      (filters.subCategorySlugs && filters.subCategorySlugs.length > 0) ||
      (filters.brandSlugs && filters.brandSlugs.length > 0) ||
      filters.isNew ||
      filters.productType ||
      filters.minPrice != null ||
      filters.maxPrice != null
  );

  if (!hasListingScope) {
    return { data: [], meta: { totalCount: 0 } };
  }

  return getProducts(filters);
}

export async function cmsGetProductDetails(params: {
  productType: ProductType;
  uuid: string;
  preview?: boolean;
}) {
  const productDetails = await getProductDetails(params.productType, params.uuid, {
    preview: params.preview ?? false,
  });

  if (!productDetails) {
    throw new Error("Product not found");
  }

  return productDetails;
}

export async function cmsGetVoucherProductDetails(params: {
  uuid?: string;
  lmsProductId?: string;
}) {
  return getVoucherProductDetails(params);
}

/** Matches `/api/cms/rewardsHome` response shape (includes offers + brandSectionMeta). */
async function buildRewardsHomePayload() {
  const response = await getRewardsHomeData();

  if (response?.brandSection?.BrandMain) {
    const offers = response.brandSection.BrandMain.map((brand: any) => {
      const fullImageUrl = toCmsAbsoluteUrl(serverConfig().CMS_BASE_URL, mediaUrl(brand.image));
      return {
        id: brand.id,
        header: brand.header,
        imageUrl: fullImageUrl,
        imageLink: brand.imageLink || "",
      };
    });

    const brandSectionMeta = {
      tileHeader: response.brandSection.tileHeader || null,
      tileSubHeader: response.brandSection.tileSubHeader || null,
      buttonName: response.brandSection.buttonName || null,
      buttonLink: response.brandSection.buttonLink || null,
    };

    return { ...response, offers, brandSectionMeta };
  }

  return { ...response, offers: [], brandSectionMeta: null };
}

export async function cmsGetRewardsHomeData() {
  return buildRewardsHomePayload();
}

export async function cmsGetVoucherOffers() {
  return buildRewardsHomePayload();
}

export async function cmsGetVoucherPageContent() {
  return getVoucherPageContent();
}

export async function cmsGetLandingPageData() {
  if (isDemoMode()) return demoLandingPageData;
  const data = await getLandingPageData();
  if (!data) {
    throw new Error("Landing page data not found");
  }
  return data;
}

export async function cmsGetContactUsContent() {
  return getContactUsContent();
}

export async function cmsGetPrivacyPolicyContent() {
  return getPrivacyPolicyContent();
}

export async function cmsGetTermsAndConditionsContent() {
  return getTermsAndConditionsContent();
}

export async function cmsGetFaqContent(slug?: string) {
  return getFaqDocs(slug != null && slug !== "" ? slug : "faq-doc");
}

export async function cmsGetExclusiveDeals() {
  if (isDemoMode()) return demoExclusiveDeals;
  const data = await getExclusiveDeals("*");
  if (!data) {
    throw new Error("Exclusive deals data not found");
  }
  return data;
}

export async function cmsGetDealDetails(id: string | number) {
  const data = await getDealDetails(id);
  if (!data) {
    throw new Error("Deal not found");
  }
  return data;
}

export async function cmsGetDealStoreCarousels(channelCode: string = "AXISEDGE") {
  return getDealStoreCarousels(channelCode);
}

export async function cmsGetHandpickedCarousel() {
  return getHandpickedCarouselSimplified();
}

export async function cmsGetWebsiteConfigs() {
  if (isDemoMode()) return {};
  try {
    const data = await getWebsiteConfigs();
    return data ?? {};
  } catch {
    return {};
  }
}
