import { keepPreviousData } from "@tanstack/query-core";
import { useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { useCallback } from "react";
import { QueryStaleTime } from "@/lib/constants";
import { Product, ProductListingFilters, ProductType } from "@/common/cmsEntities/productEntities";
import { ListResponse } from "@/common/cmsEntities/commonEntities";
import { RewardsHomeData } from "@/common/cmsEntities/edgeRewardsHome";
import { createQueryKey } from "@/apis/utils";
import { DealBrand, DealsApiResponse } from "@/common/cmsEntities/dealEntities";
import {
  ContactUsContent,
  DealStoreCarouselData,
  FaqContent,
  PrivacyPolicyContent,
  TermsAndConditionsContent,
  VoucherPageContent,
} from "@/app/api/cms/cmsService";
import {
  cmsGetAvailableProductFilters,
  cmsGetContactUsContent,
  cmsGetDealDetails,
  cmsGetDealStoreCarousels,
  cmsGetExclusiveDeals,
  cmsGetFaqContent,
  cmsGetLandingPageData,
  cmsGetPrivacyPolicyContent,
  cmsGetProductCategories,
  cmsGetProductDetails,
  cmsGetProducts,
  cmsGetRewardsHomeData,
  cmsGetTermsAndConditionsContent,
  cmsGetVoucherOffers,
  cmsGetVoucherPageContent,
  cmsGetVoucherProductDetails,
} from "@/app/actions/cmsData";
import { useLandingPageInitialData } from "@/Provider/LandingPageInitialDataProvider";
import { keyBy } from "es-toolkit";

interface ProductCategoriesParams {
  productType: ProductType;
}

export function getProductCategoriesQueryKey(params: ProductCategoriesParams) {
  return createQueryKey("getProductCategories", params);
}

export function useGetProductCategories(params: ProductCategoriesParams) {
  return useQuery({
    queryKey: getProductCategoriesQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetProductCategories(params.productType);
    },
  });
}

interface AvailableProductFiltersParams {
  categorySlug: string;
}

export function getAvailableProductFiltersQueryKey(params: AvailableProductFiltersParams) {
  return createQueryKey("getAvailableProductFilters", params);
}

export function useGetAvailableProductFilters(params: AvailableProductFiltersParams) {
  return useQuery({
    queryKey: getAvailableProductFiltersQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetAvailableProductFilters(params.categorySlug);
    },
  });
}

export function getAllProductsQueryKey(params?: ProductListingFilters) {
  return createQueryKey("getAllProducts", params);
}

export function useGetAllProducts(
  params: ProductListingFilters,
  options?: Omit<UseQueryOptions<ListResponse<Product>>, "queryKey" | "queryFn">
) {
  return useQuery({
    queryKey: getAllProductsQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    ...options,

    queryFn: async () => {
      return cmsGetProducts(params);
    },
  });
}

export function getProductsByIdsQueryKey(productIds?: string[], includeInactive?: boolean) {
  return createQueryKey("getAllProductsByIds", { productIds, includeInactive: !!includeInactive });
}

export function useGetProductsByIds(productIds: string[], options?: { includeInactive?: boolean }) {
  const queryClient = useQueryClient();
  const includeInactive = options?.includeInactive ?? false;

  return useQuery({
    queryKey: getProductsByIdsQueryKey(productIds.sort(), includeInactive),
    enabled: !!productIds?.length,
    placeholderData: keepPreviousData,

    queryFn: async () => {
      const productsMap =
        queryClient.getQueryData<Map<string, Product>>(
          getProductsByIdsQueryKey(undefined, includeInactive)
        ) || new Map<string, Product>();

      const existingProductIds = new Set(productsMap.keys());
      const missingProductIds = productIds.filter((id) => !existingProductIds.has(id));

      if (!missingProductIds.length) {
        return productIds.map((id) => productsMap.get(id)).filter(Boolean) as Product[];
      }

      const response = await cmsGetProducts({
        productIds: missingProductIds,
        page: 1,
        perPage: missingProductIds.length,
        includeInactive,
      } as ProductListingFilters);

      const products = keyBy(response?.data || [], (it) => it.productId);

      missingProductIds.forEach((it) => {
        if (products[it]) {
          productsMap.set(it, products[it]);
        }
      });

      queryClient.setQueryData(getProductsByIdsQueryKey(undefined, includeInactive), productsMap);

      return productIds.map((id) => productsMap.get(id)).filter(Boolean) as Product[];
    },
  });
}

interface ProductDetailsParams {
  productType: ProductType;
  uuid: string;
  preview?: boolean;
  keepPreviousData?: boolean;
}

type ProductDetailsQueryKeyParams = Pick<ProductDetailsParams, "productType" | "uuid" | "preview">;

export function getProductDetailsQueryKey(params: ProductDetailsQueryKeyParams) {
  return createQueryKey("getProductDetails", {
    productType: params.productType,
    uuid: params.uuid,
    preview: params.preview ?? false,
  });
}

function createProductDetailsQueryFn(params: ProductDetailsParams) {
  const preview = params.preview ?? false;

  return async () => {
    return cmsGetProductDetails({
      productType: params.productType,
      uuid: params.uuid,
      preview,
    });
  };
}

export function usePrefetchProductDetails() {
  const queryClient = useQueryClient();

  return useCallback(
    (params: ProductDetailsParams) => {
      const preview = params.preview ?? false;

      return queryClient.prefetchQuery({
        queryKey: getProductDetailsQueryKey(params),
        queryFn: createProductDetailsQueryFn(params),
        staleTime: preview ? QueryStaleTime.FIVE_MINUTES : QueryStaleTime.SIXTY_MINUTES,
      });
    },
    [queryClient]
  );
}

export function useGetProductDetails(params: ProductDetailsParams) {
  const preview = params.preview ?? false;

  return useQuery({
    enabled: !!params.uuid,
    queryKey: getProductDetailsQueryKey(params),
    staleTime: preview ? QueryStaleTime.FIVE_MINUTES : QueryStaleTime.SIXTY_MINUTES,
    retry: false,
    placeholderData: params.keepPreviousData ? keepPreviousData : undefined,

    queryFn: createProductDetailsQueryFn(params),
  });
}

export function getVoucherProductDetailsQueryKey(params: { uuid?: string; lmsProductId?: string }) {
  return createQueryKey("getVoucherProductDetails", {
    uuid: params.uuid || "",
    lmsProductId: params.lmsProductId || "",
  });
}

export function useGetVoucherProductDetails(params: { uuid?: string; lmsProductId?: string }) {
  const uuid = params.uuid?.trim();
  const lmsProductId = params.lmsProductId?.trim();

  return useQuery({
    enabled: !!uuid || !!lmsProductId,
    queryKey: getVoucherProductDetailsQueryKey({ uuid, lmsProductId }),
    staleTime: QueryStaleTime.FIVE_MINUTES,
    retry: false,
    queryFn: async () => {
      const details = await cmsGetVoucherProductDetails({ uuid, lmsProductId });
      return details ?? null;
    },
  });
}

export function getRewardsHomeDataQueryKey() {
  return createQueryKey("getRewardsHomeData");
}

export function useGetRewardsHomeData() {
  return useQuery({
    queryKey: getRewardsHomeDataQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetRewardsHomeData() as Promise<RewardsHomeData>;
    },
  });
}

interface VoucherOffer {
  id: number;
  header: string;
  imageUrl: string;
  imageLink: string;
}

interface BrandSectionMeta {
  tileHeader: string | null;
  tileSubHeader: string | null;
  buttonName: string | null;
  buttonLink: string | null;
}

interface VoucherOffersResponse {
  offers: VoucherOffer[];
  brandSectionMeta: BrandSectionMeta | null;
}

export function getVoucherOffersQueryKey() {
  return createQueryKey("getVoucherOffers");
}

export function useGetVoucherOffers() {
  return useQuery({
    queryKey: getVoucherOffersQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetVoucherOffers() as Promise<VoucherOffersResponse>;
    },
  });
}

export function getVoucherPageContentQueryKey() {
  return createQueryKey("getVoucherPageContent");
}

export function useGetVoucherPageContent() {
  return useQuery({
    queryKey: getVoucherPageContentQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    queryFn: async () => {
      return cmsGetVoucherPageContent() as Promise<VoucherPageContent>;
    },
  });
}

export function getLandingPageDataQueryKey() {
  return createQueryKey("getLandingPageData");
}

export function useGetLandingPageData() {
  const initialData = useLandingPageInitialData();
  const hasInitialData = initialData !== undefined;

  return useQuery({
    queryKey: getLandingPageDataQueryKey(),
    staleTime: QueryStaleTime.FIVE_MINUTES,
    initialData,
    initialDataUpdatedAt: hasInitialData ? Date.now() : undefined,
    refetchOnMount: hasInitialData ? false : true,

    queryFn: async () => {
      return cmsGetLandingPageData();
    },
  });
}

export function getContactUsContentQueryKey() {
  return createQueryKey("getContactUsContent");
}

export function useGetContactUsContent() {
  return useQuery({
    queryKey: getContactUsContentQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetContactUsContent() as Promise<ContactUsContent>;
    },
  });
}

export function getPrivacyPolicyContentQueryKey() {
  return createQueryKey("getPrivacyPolicyContent");
}

export function useGetPrivacyPolicyContent() {
  return useQuery({
    queryKey: getPrivacyPolicyContentQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetPrivacyPolicyContent() as Promise<PrivacyPolicyContent>;
    },
  });
}

export function getTermsAndConditionsContentQueryKey() {
  return createQueryKey("getTermsAndConditionsContent");
}

export function useGetTermsAndConditionsContent() {
  return useQuery({
    queryKey: getTermsAndConditionsContentQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    queryFn: async (): Promise<TermsAndConditionsContent> => {
      return (await cmsGetTermsAndConditionsContent()) as TermsAndConditionsContent;
    },
  });
}

export function getFaqContentQueryKey(slug?: string) {
  return createQueryKey("getFaqContent", { slug });
}

export function useGetFaqContent(slug?: string) {
  return useQuery({
    queryKey: getFaqContentQueryKey(slug),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    queryFn: async (): Promise<FaqContent> => {
      return cmsGetFaqContent(slug);
    },
  });
}

export type { DealBrand, DealsApiResponse };

export function getExclusiveDealsQueryKey() {
  return createQueryKey("getExclusiveDeals");
}

export function useGetExclusiveDeals() {
  return useQuery({
    queryKey: getExclusiveDealsQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      return cmsGetExclusiveDeals();
    },
  });
}

interface DealDetailsParams {
  id: string | number;
}

export function getDealDetailsQueryKey(params: DealDetailsParams) {
  return createQueryKey("getDealDetails", params);
}

export function useGetDealDetails(params: DealDetailsParams) {
  return useQuery({
    enabled: !!params.id,
    queryKey: getDealDetailsQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    retry: false,

    queryFn: async () => {
      return cmsGetDealDetails(params.id);
    },
  });
}

export function getDealStoreCarouselsQueryKey(channelCode?: string) {
  return createQueryKey("getDealStoreCarousels", { channelCode });
}

export function useGetDealStoreCarousels(channelCode: string = "AXISEDGE") {
  return useQuery({
    queryKey: getDealStoreCarouselsQueryKey(channelCode),
    staleTime: QueryStaleTime.FIVE_MINUTES,

    queryFn: async () => {
      return cmsGetDealStoreCarousels(channelCode) as Promise<DealStoreCarouselData>;
    },
  });
}
