import axios, { AxiosResponse } from "axios";
import qs from "qs";
import {
  AvailableProductFilters,
  LmsProductInfo,
  Product,
  ProductCategory,
  ProductDetails,
  ProductListingFilters,
  ProductType,
  SortBy,
} from "@/common/cmsEntities/productEntities";
import { first } from "es-toolkit/compat";
import { ListResponse } from "@/common/cmsEntities/commonEntities";
import { keyBy, startCase } from "es-toolkit";
import { CategoryTileComponent, RewardsHomeData } from "@/common/cmsEntities/edgeRewardsHome";
import {
  BannerComponent,
  FooterMetaComponent,
  FooterSupportComponent,
  HeaderComponent,
  ImageData,
  LandingCategoryTileComponent,
  ProcessedLandingPageData,
  RushHourTileComponent,
  SimplifiedBanner,
  SimplifiedBannerCarousel,
  SimplifiedCategory,
  SimplifiedCategoryTile,
  SimplifiedCuratedCarousel,
  SimplifiedCuratedProduct,
  SimplifiedFooterSupport,
  SimplifiedHeader,
  SimplifiedIcon,
} from "@/common/cmsEntities/landingPageEntities";
import { getLmsProductsInfo, mockMissingLmsProductInfo } from "@/app/api/cms/priceStockCache";
import { buildCmsCacheKey, withCmsCache } from "@/app/api/cms/cmsResponseCache";
import {
  refreshLmsOnDealStoreCarousels,
  refreshLmsOnHandpickedCarousel,
  refreshLmsOnLandingPage,
  refreshLmsOnProductDetails,
  refreshLmsOnProductList,
} from "@/app/api/cms/refreshLmsOnStaleCache";
import { DealBrand } from "@/common/cmsEntities/dealEntities";
import { HttpsProxyAgent } from "https-proxy-agent";
import { serverConfig } from "@/lib/serverConfig";
import { CmsPaths } from "@/lib/constants";
import {
  mediaBestFormatUrl,
  mediaUrl,
  toCmsAbsoluteUrl,
  unwrapEntity,
  unwrapRelation,
} from "@/lib/cms/strapiAdapter";
import { attachBackendRequestLogging } from "@/lib/backendRequestLogger";

const HTTPS_PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || undefined;
const proxyConfig: any = HTTPS_PROXY
  ? {
      proxy: false,
      httpsAgent: new HttpsProxyAgent(HTTPS_PROXY),
    }
  : {};

const axiosClient = axios.create({
  ...proxyConfig,
  baseURL: serverConfig().CMS_BASE_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
    "x-api-key": serverConfig().CMS_API_KEY,
    "x-request-type": "common",
    Authorization: `Bearer ${serverConfig().CMS_PRODUCTS_AUTH_TOKEN}`,
  },
});

attachBackendRequestLogging(axiosClient, "CMS");

const elasticSearchPath = CmsPaths.ELASTIC_SEARCH_PATH!;
const productsPath = CmsPaths.PRODUCTS_PATH!;
const categoriesPath = CmsPaths.PRODUCT_CATEGORIES_PATH!;
const rewardsHomePath = CmsPaths.REWARDS_HOME_PATH!;
const landingPagePath = CmsPaths.LANDING_PAGE_PATH!;
const voucherPagePath = CmsPaths.VOUCHER_PAGE_PATH!;
const faqDocsPath = CmsPaths.FAQ_DOCS_PATH!;

function paramsSerializer(params: any): string {
  return qs.stringify(params, { arrayFormat: "repeat", encode: false });
}

function getProductDetailsRequestConfig(productType: ProductType, preview: boolean) {
  if (!preview) {
    const headers =
      productType === ProductType.digital_voucher
        ? {
            Authorization: `Bearer ${serverConfig().CMS_VOUCHER_AUTH_TOKEN}`,
          }
        : {};

    return { headers, requestType: "common" as const };
  }

  const config = serverConfig();
  const authToken =
    productType === ProductType.digital_voucher
      ? config.CMS_VOUCHER_AUTH_TOKEN
      : config.CMS_PRODUCTS_AUTH_TOKEN;

  return {
    requestType: "common" as const,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.CMS_API_KEY,
      "x-request-type": "common",
      Authorization: `Bearer ${authToken}`,
    },
  };
}

function getProductDetailsPopulate(preview: boolean) {
  return {
    seller: true,
    price: true,
    primaryImage: true,
    categories: true,
    subCategories: true,
    brands: true,
    media: true,
    tag_mappings: preview
      ? { populate: { 0: "tags", 1: "channels", 2: "products" } }
      : {
          populate: {
            tags: true,
            channels: true,
            products: true,
          },
        },
  };
}

/** CMS query params for GET /api/products — draft preview matches Strapi URL param order. */
function buildProductDetailsCmsParams(filters: Record<string, unknown>, preview: boolean) {
  const populate = getProductDetailsPopulate(preview);

  // Key insertion order must match Strapi curl: filters → status → populate
  if (preview) {
    return {
      filters,
      status: "draft" as const,
      populate,
    };
  }

  return {
    filters,
    populate,
  };
}

function sanitizeSearchQuery(q: string | undefined): string {
  if (q == null || typeof q !== "string") return "";
  return q.trim().replace(/\s+/g, " ");
}

const listingPopulate = {
  seller: true,
  price: true,
  primaryImage: true,
  categories: true,
  brands: true,
};

function mapStrapiEntityToListingProduct(
  entity: any,
  fallbackProductType: ProductType,
  forceInactive: boolean
): Omit<Product, "lmsProductInfo"> | undefined {
  const p = unwrapEntity<any>(entity);
  const lmsProductId = (p.code || p.sku || "").toString().trim();
  if (!lmsProductId) {
    return undefined;
  }

  const brands = unwrapRelation<any>(p.brands);
  const categories = unwrapRelation<any>(p.categories);

  return {
    uuid: p.productId,
    productId: lmsProductId,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    productType: p.productType || fallbackProductType,
    isActive: forceInactive ? false : p.isActive !== false,
    image: mediaUrl(p.primaryImage),
    brand: first(brands)?.name || "",
    seller: unwrapEntity<any>(p.seller)?.name || "",
    category: first(categories)?.slug || "",
    price: p.price?.mrp || 0,
    redeemType: p.redeemType,
    sequence: p.sequence,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

async function queryStrapiProductByLmsId(
  lmsProductId: string,
  productType: ProductType,
  preview: boolean
): Promise<Omit<Product, "lmsProductInfo"> | undefined> {
  const { headers } = getProductDetailsRequestConfig(productType, preview);
  const populate = listingPopulate;

  const filtersToTry = [{ code: { $eq: lmsProductId } }, { sku: { $eq: lmsProductId } }];

  for (const filters of filtersToTry) {
    const params = preview
      ? { filters, status: "draft" as const, populate }
      : { filters, populate };

    const response = await axiosClient.get(productsPath, {
      params,
      paramsSerializer,
      headers,
    });

    const entity = first(response.data?.data || []);
    if (entity) {
      return mapStrapiEntityToListingProduct(entity, productType, preview);
    }
  }

  return undefined;
}

async function fetchInactiveProductsFromStrapi(
  lmsProductIds: string[]
): Promise<Omit<Product, "lmsProductInfo">[]> {
  const results = await Promise.all(
    lmsProductIds.map(async (lmsProductId) => {
      try {
        const published = await Promise.all([
          queryStrapiProductByLmsId(lmsProductId, ProductType.digital_voucher, false),
          queryStrapiProductByLmsId(lmsProductId, ProductType.physical, false),
        ]);
        const publishedHit = published.find(Boolean);
        if (publishedHit) {
          return publishedHit;
        }

        const drafts = await Promise.all([
          queryStrapiProductByLmsId(lmsProductId, ProductType.digital_voucher, true),
          queryStrapiProductByLmsId(lmsProductId, ProductType.physical, true),
        ]);
        return drafts.find(Boolean);
      } catch (error) {
        console.warn("[order-history-cms] Strapi lookup failed", {
          lmsProductId,
          error: error instanceof Error ? error.message : String(error),
        });
        return undefined;
      }
    })
  );

  return results.filter(Boolean) as Omit<Product, "lmsProductInfo">[];
}

interface EsResponse {
  hits: {
    total: {
      value: number;
      relation: string;
    };
    hits: Array<{
      _id: string;
      _source: any;
    }>;
  };
  aggregations?: any;
}

const SEARCH_CACHE_TTL_SECONDS = Number(process.env.CMS_SEARCH_CACHE_TTL_SECONDS) || 120;

export async function getProducts(filters: ProductListingFilters): Promise<ListResponse<Product>> {
  const startedAt = Date.now();
  try {
    const hasSearchQuery = !!sanitizeSearchQuery(filters.query);
    const isTypeahead = hasSearchQuery && (filters.perPage ?? 50) <= 10;
    const cacheKey = buildCmsCacheKey("products", {
      ...(filters as unknown as Record<string, unknown>),
      lmsIdField: "code-or-sku",
    });
    const response = await withCmsCache(cacheKey, () => fetchProductsFromCms(filters), {
      refreshStale: refreshLmsOnProductList,
      preferCache: isTypeahead,
      ttlSeconds: hasSearchQuery ? SEARCH_CACHE_TTL_SECONDS : undefined,
    });

    const data = response?.data || [];
    console.warn("[product-listing-done]", {
      durationMs: Date.now() - startedAt,
      cacheKey,
      filters: {
        page: filters.page,
        perPage: filters.perPage,
        productType: filters.productType,
        categorySlug: filters.categorySlug,
        query: filters.query,
        productIdsCount: filters.productIds?.length || 0,
        sortBy: filters.sortBy,
        isNew: filters.isNew,
      },
      returned: data.length,
      totalCount: response?.meta?.totalCount ?? 0,
      withLmsInfo: data.filter((p) => !!p.lmsProductInfo).length,
      inStock: data.filter((p) => p.lmsProductInfo?.isInStock).length,
      unavailable: data.filter(
        (p) => (p.lmsProductInfo as { isUnavailable?: boolean } | undefined)?.isUnavailable
      ).length,
      sample: data.slice(0, 5).map((p) => ({
        productId: p.productId,
        lmsProductId: p.lmsProductInfo?.productId,
        isInStock: p.lmsProductInfo?.isInStock,
        isUnavailable: (p.lmsProductInfo as { isUnavailable?: boolean } | undefined)?.isUnavailable,
        currencies: Object.keys(p.lmsProductInfo?.productCurrencies || {}),
      })),
    });

    return response;
  } catch (error) {
    console.error("[product-listing-done] failed", {
      durationMs: Date.now() - startedAt,
      filters: {
        page: filters.page,
        perPage: filters.perPage,
        productType: filters.productType,
        categorySlug: filters.categorySlug,
        query: filters.query,
      },
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      data: [],
      meta: {
        totalCount: 0,
      },
    };
  }
}

async function fetchProductsFromCms(
  filters: ProductListingFilters
): Promise<ListResponse<Product>> {
  const {
    page,
    perPage,
    query,
    productType,
    categorySlug,
    subCategorySlugs,
    brandSlugs,
    minPrice,
    maxPrice,
    isNew,
    productIds,
    includeInactive,
    sortBy,
  } = filters;

  // Order history lookups may pass includeInactive so deactivated / unpublished
  // products still resolve. Skip catalog-only ES constraints in that case.
  const isInactiveIdLookup = !!includeInactive && !!productIds?.length;
  const mustConditions: any[] = isInactiveIdLookup
    ? []
    : [
        { exists: { field: "primaryImage.url" } },
        { exists: { field: "sku" } },
        { term: { isActive: true } },
      ];

  const searchQuery = sanitizeSearchQuery(query);
  if (searchQuery) {
    const queryNoSpaces = searchQuery.replace(/\s/g, "");

    mustConditions.push({
      bool: {
        should: [
          { term: { "code.keyword": { value: searchQuery, boost: 20 } } },
          { term: { "sku.keyword": { value: searchQuery, boost: 20 } } },
          ...(queryNoSpaces.length >= 2 && queryNoSpaces !== searchQuery
            ? [
                { term: { "code.keyword": { value: queryNoSpaces, boost: 18 } } },
                { term: { "sku.keyword": { value: queryNoSpaces, boost: 18 } } },
                { match_phrase_prefix: { name: { query: queryNoSpaces, boost: 7 } } },
                { match_phrase_prefix: { "brands.name": { query: queryNoSpaces, boost: 6 } } },
              ]
            : []),
          { match_phrase: { name: { query: searchQuery, boost: 12 } } },
          { match_phrase: { "brands.name": { query: searchQuery, boost: 11 } } },
          { match_phrase_prefix: { name: { query: searchQuery, boost: 8 } } },
          { match_phrase_prefix: { "brands.name": { query: searchQuery, boost: 7 } } },
          {
            multi_match: {
              query: searchQuery,
              fields: ["name^3", "brands.name^2", "categories.name^1.5", "subCategories.name^1.5"],
              type: "best_fields",
              tie_breaker: 0.3,
              ...(searchQuery.length >= 4
                ? {
                    fuzziness: "AUTO" as const,
                    prefix_length: 2,
                    fuzzy_transpositions: true,
                  }
                : {}),
              boost: 5,
            },
          },
        ],
        minimum_should_match: 1,
      },
    });
  }

  if (isNew) {
    mustConditions.push({ term: { "tags.slug.keyword": "new" } });
  }

  if (productIds?.length) {
    mustConditions.push({ terms: { "code.keyword": productIds } });
  }

  if (productType) {
    mustConditions.push({
      term: { "productType.keyword": productType },
    });
  }

  if (categorySlug) {
    mustConditions.push({ term: { "categories.slug.keyword": categorySlug } });
  }

  if (subCategorySlugs?.length) {
    mustConditions.push({ terms: { "subCategories.slug.keyword": subCategorySlugs } });
  }

  if (brandSlugs?.length) {
    mustConditions.push({ terms: { "brands.slug.keyword": brandSlugs } });
  }

  if (minPrice || maxPrice) {
    const priceFilters: any = {};
    if (minPrice) {
      priceFilters["gte"] = minPrice;
    }

    if (maxPrice) {
      priceFilters["lte"] = maxPrice;
    }

    mustConditions.push({ range: { "price.mrp": priceFilters } });
  }

  // For relevance: when there's a search query, use _score so closest matches rank first; else use sequence.
  const useRelevanceScore = !!searchQuery && (sortBy === SortBy.relevance || !sortBy);
  const sortByOptions: Record<string, any> = {
    [SortBy.priceLowToHigh]: [{ "price.mrp": { order: "asc" } }],
    [SortBy.priceHighToLow]: [{ "price.mrp": { order: "desc" } }],
    [SortBy.relevance]: useRelevanceScore
      ? [{ _score: { order: "desc" } }, { sequence: { order: "asc", missing: "_last" } }]
      : [{ sequence: { order: "asc", missing: "_last" } }],
    [SortBy.newestFirst]: [
      { updatedAt: { order: "desc", missing: "_last" } },
      { createdAt: { order: "desc", missing: "_last" } },
    ],
  };

  const sortOption = sortByOptions[sortBy || SortBy.relevance];
  const sortClause = sortOption;

  const finalPage = page ?? 1;
  const finalPerPage = Math.min(perPage ?? 50, 500);
  const requestedTotal = finalPage * finalPerPage;
  const isTypeahead = !!searchQuery && finalPerPage <= 10;
  const esSize = Math.min(
    searchQuery && isTypeahead
      ? Math.max(requestedTotal, Math.ceil(finalPerPage * 1.5))
      : 500,
    500
  );

  const queryBody = {
    from: 0,
    size: esSize,
    _source: [
      "productId",
      "code",
      "sku",
      "name",
      "slug",
      "productType",
      "isActive",
      "primaryImage.url",
      "brands.name",
      "seller.name",
      "categories.slug",
      "tags.slug",
      "price.mrp",
      "redeemType",
      "sequence",
      "createdAt",
      "updatedAt",
    ],
    query: {
      bool: {
        must: mustConditions,
        must_not: isInactiveIdLookup
          ? []
          : [{ term: { "primaryImage.url.keyword": "" } }, { term: { sku: "" } }],
      },
    },
    sort: sortClause,
  };

  const response = await axiosClient.post<any, AxiosResponse<EsResponse>>(
    elasticSearchPath,
    queryBody
  );
  const data = response.data;

  const hits = data.hits.hits || [];
  let foundProducts: Omit<Product, "lmsProductInfo">[] = hits.map((hit) => {
    const brands: any[] = hit._source.brands || [];
    const categories: any[] = hit._source.categories || [];
    const tags: any[] = hit._source.tags || [];

    const isNew = tags.some((tag) => tag.slug === "new");

    const lmsProductId = (hit._source.code || hit._source.sku || hit._source.defaultSKU || "")
      .toString()
      .trim();

    return {
      uuid: hit._source.productId,
      productId: lmsProductId,
      sku: hit._source.sku,
      name: hit._source.name,
      slug: hit._source.slug,
      productType: hit._source.productType,
      isActive: hit._source.isActive !== false,
      image: hit._source.primaryImage?.url || "",
      brand: first(brands)?.name || "",
      seller: hit._source.seller?.name || "",
      category: first(categories)?.slug || "",
      price: hit._source.price?.mrp || 0,
      isNew: isNew,
      redeemType: hit._source.redeemType,
      sequence: hit._source.sequence,
      createdAt: hit._source.createdAt,
      updatedAt: hit._source.updatedAt,
    };
  });

  if (isInactiveIdLookup) {
    const foundIds = new Set(foundProducts.map((product) => product.productId));
    const missingIds = productIds.filter((id) => id && !foundIds.has(id));
    if (missingIds.length) {
      const strapiProducts = await fetchInactiveProductsFromStrapi(missingIds);
      foundProducts = foundProducts.concat(strapiProducts);
    }
  }

  // Newest first: apply isNew (true first) then updatedAt, createdAt in app (ES has no isNew field)
  if (sortBy === SortBy.newestFirst) {
    foundProducts = [...foundProducts].sort((a, b) => {
      const aNew = a.isNew ? 1 : 0;
      const bNew = b.isNew ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      const aUpdated = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bUpdated = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      if (bUpdated !== aUpdated) return bUpdated - aUpdated;
      const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bCreated - aCreated;
    });
  }

  if (!foundProducts.length) {
    return {
      data: [],
      meta: {
        totalCount: 0,
      },
    };
  }

  const productsWithIds = foundProducts.filter((it) => !!it.productId);
  const foundProductIds = productsWithIds.map((it) => it.productId);
  const lmsProductInfos = await getLmsProductsInfo(foundProductIds);
  const productInfosByProductId = keyBy(lmsProductInfos, (it) => it.productId);

  const isFetchByProductIds = !!productIds?.length;

  let matchedByRedis = 0;
  let mockedMissing = 0;
  let droppedMissing = 0;
  const droppedIds: string[] = [];

  const products: Product[] = productsWithIds
    .map((product) => {
      const lmsProductInfo = productInfosByProductId[product.productId];
      if (lmsProductInfo) {
        matchedByRedis++;
        return {
          ...product,
          lmsProductInfo,
        };
      }
      if (isFetchByProductIds) {
        mockedMissing++;
        return {
          ...product,
          lmsProductInfo: mockMissingLmsProductInfo(product),
        };
      }
      droppedMissing++;
      if (droppedIds.length < 15) droppedIds.push(product.productId);
      return undefined;
    })
    .filter(Boolean) as Product[];

  const sortedProducts =
    isFetchByProductIds && sortBy === undefined
      ? products
      : [...products].sort((a, b) => {
          const aInStock = a.lmsProductInfo?.isInStock ? 1 : 0;
          const bInStock = b.lmsProductInfo?.isInStock ? 1 : 0;
          if (aInStock !== bInStock) return bInStock - aInStock;
          return 0;
        });

  const start = (finalPage - 1) * finalPerPage;
  const paginatedProducts = sortedProducts.slice(start, start + finalPerPage);

  const esTotal = data.hits.total?.value ?? 0;
  const fetchedAll = hits.length >= esTotal || hits.length < esSize;
  const totalCount = fetchedAll ? sortedProducts.length : esTotal;

  console.warn("[listing-redis-join]", {
    isFetchByProductIds,
    filters: {
      page: finalPage,
      perPage: finalPerPage,
      productType,
      categorySlug,
      query: searchQuery || undefined,
    },
    esTotal,
    esHitsFetched: hits.length,
    withProductId: productsWithIds.length,
    redisInfosReturned: lmsProductInfos.length,
    redisInfosKeyed: Object.keys(productInfosByProductId).length,
    matchedByRedis,
    mockedMissing,
    droppedMissing,
    afterJoinCount: sortedProducts.length,
    pageReturned: paginatedProducts.length,
    totalCount,
    sampleDroppedIds: droppedIds,
    sampleRedisJsonProductIds: lmsProductInfos.slice(0, 5).map((it) => it.productId),
    sampleRequestedProductIds: foundProductIds.slice(0, 5),
    samplePage: paginatedProducts.slice(0, 5).map((p) => ({
      productId: p.productId,
      lmsProductId: p.lmsProductInfo?.productId,
      isInStock: p.lmsProductInfo?.isInStock,
      isUnavailable: (p.lmsProductInfo as { isUnavailable?: boolean } | undefined)?.isUnavailable,
      currencies: Object.keys(p.lmsProductInfo?.productCurrencies || {}),
    })),
  });

  return {
    data: paginatedProducts,
    meta: {
      totalCount,
    },
  };
}

const VOUCHER_STORE_COLLECTION_KEY = "AXIS|VOUCHER";
export async function getProductCategories(
  productType: ProductType
): Promise<ListResponse<ProductCategory>> {
  const isVoucher = productType === ProductType.digital_voucher;

  return withCmsCache(
    buildCmsCacheKey("product-categories", {
      productType,
      ...(isVoucher ? { channel: "AXISVOUCHER" } : {}),
    }),
    async () => {
      const params = {
        populate: { primaryImage: true },
        ...(isVoucher
          ? {
              filters: {
                collectionKey: {
                  $contains: VOUCHER_STORE_COLLECTION_KEY,
                },
              },
            }
          : {}),
      };

      const headers = isVoucher
        ? {
            Authorization: `Bearer ${serverConfig().CMS_VOUCHER_AUTH_TOKEN}`,
          }
        : {};

      const response = await axiosClient.get<any>(categoriesPath, {
        params,
        paramsSerializer,
        headers,
      });

      const categories = response.data?.data || [];

      const mapped = categories.map((category: any) => {
        const attrs = category;

        return {
          name: attrs.name,
          id: category.id,
          slug: attrs.slug,
          imageUrl: mediaUrl(attrs?.primaryImage),
        } as ProductCategory;
      });

      return {
        data: mapped,
        meta: {
          totalCount: mapped.length,
        },
      } as ListResponse<ProductCategory>;
    }
  );
}

export async function getRewardHomeProductCategories(): Promise<ListResponse<ProductCategory>> {
  return withCmsCache("reward-home-product-categories", async () => {
    // the categories should be fetched from the EdgeRewardsHome component
    // Strapi v5: use 'on' fragment API for polymorphic dynamic zones
    const params = {
      populate: {
        EdgeRewardsHome: {
          on: {
            "category-component.category-tile": {
              populate: {
                CategoryRC: { populate: { image: true } },
                image: true,
              },
            },
          },
        },
      },
    };

    const response = await axiosClient.get<any, AxiosResponse<any>>(rewardsHomePath, {
      params,
      paramsSerializer,
    });

    const responseData = response.data?.data;
    const components = responseData?.EdgeRewardsHome ?? [];
    const categoryTileKey = "category-component.category-tile";
    const categoryTile = components.find(
      (c: any) => c.__component === categoryTileKey
    ) as unknown as CategoryTileComponent;

    const categories = categoryTile?.CategoryRC || [];

    const categoryOptions = categories.map((it: any) => ({
      name: it.header,
      slug: it.imageLink, // this is how data is coming
      imageUrl: mediaUrl(it.image),
    }));

    return {
      data: categoryOptions,
      meta: {
        totalCount: categoryOptions.length,
      },
    } as ListResponse<ProductCategory>;
  });
}

export async function getProductFilters(categorySlug: string): Promise<AvailableProductFilters> {
  return withCmsCache(buildCmsCacheKey("product-filters", { categorySlug }), async () => {
    const query = {
      size: 0,
      query: {
        bool: {
          must: [
            {
              term: {
                ...(categorySlug === "new"
                  ? { "tags.slug.keyword": "new" }
                  : { "categories.slug.keyword": categorySlug }),
              },
            },
            {
              exists: {
                field: "primaryImage.url",
              },
            },
            {
              term: {
                isActive: true,
              },
            },
          ],
          must_not: [
            {
              term: {
                "primaryImage.url.keyword": "",
              },
            },
          ],
        },
      },
      aggs: {
        subCategories: {
          terms: {
            field: "subCategories.slug.keyword",
            size: 100,
          },
        },
        brands: {
          terms: {
            field: "brands.slug.keyword",
            size: 100,
          },
        },
        min_price: {
          min: {
            field: "price.mrp",
          },
        },
        max_price: {
          max: {
            field: "price.mrp",
          },
        },
      },
    };

    const response = await axiosClient.post<any, AxiosResponse<EsResponse>>(
      elasticSearchPath,
      query
    );
    const data = response.data;

    const subCategories = data.aggregations?.subCategories.buckets || [];
    const brands = data.aggregations?.brands.buckets || [];
    const minPrice = data.aggregations?.min_price.value || 0;
    const maxPrice = data.aggregations?.max_price.value || 0;

    const byName = (a: { name: string }, b: { name: string }) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

    const subCategoryOptions = subCategories
      .map((bucket: any) => ({
        name: startCase(bucket.key),
        slug: bucket.key,
        count: bucket.doc_count,
      }))
      .sort(byName);

    const brandOptions = brands
      .map((bucket: any) => ({
        name: startCase(bucket.key),
        slug: bucket.key,
        count: bucket.doc_count,
      }))
      .sort(byName);

    return {
      subCategories: subCategoryOptions,
      brands: brandOptions,
      priceRange: {
        min: minPrice,
        max: maxPrice,
      },
    } as AvailableProductFilters;
  });
}

export async function getProductDetails(
  productType: ProductType,
  uuid: string,
  options?: { preview?: boolean }
): Promise<ProductDetails | undefined> {
  const preview = options?.preview ?? false;

  const fetcher = () => fetchProductDetailsFromCms(productType, uuid, preview);

  if (preview) {
    return fetcher();
  }

  return withCmsCache(
    buildCmsCacheKey("product-details", {
      productType,
      uuid,
      status: "published",
    }),
    fetcher,
    {
      refreshStale: async (stale) => (stale ? refreshLmsOnProductDetails(stale) : stale),
    }
  );
}

async function fetchProductDetailsFromCms(
  productType: ProductType,
  uuid: string,
  preview: boolean
): Promise<ProductDetails | undefined> {
  if (!uuid) {
    return undefined;
  }

  return fetchProductDetailsFromCmsByFilters(
    productType,
    { productId: { $eq: uuid } },
    preview,
    uuid
  );
}

async function fetchProductDetailsFromCmsByFilters(
  productType: ProductType,
  filters: Record<string, unknown>,
  preview: boolean,
  fallbackUuid?: string
): Promise<ProductDetails | undefined> {
  const params = buildProductDetailsCmsParams(filters, preview);
  const { headers } = getProductDetailsRequestConfig(productType, preview);

  const response = await axiosClient.get(productsPath, {
    params,
    paramsSerializer,
    headers,
  });

  const products = response.data?.data || [];

  if (products.length === 0) {
    console.warn("[product-details] CMS returned no products", {
      preview,
      productType,
      filters,
      httpStatus: response.status,
    });
    return undefined;
  }

  const product = first(products) as any;
  const productDetails = product as ProductDetails;
  productDetails.displayName = productDetails.displayName || "";
  productDetails.name = productDetails.name || "";

  const cmsUuid = product.productId || fallbackUuid;
  productDetails.productId = productDetails.code || productDetails.sku || productDetails.productId;
  productDetails.uuid = cmsUuid || productDetails.uuid;

  const lmsProductInfos = await getLmsProductsInfo([productDetails.productId]);
  productDetails.lmsProductInfo =
    first(lmsProductInfos) || mockMissingLmsProductInfo(productDetails);

  return productDetails;
}

async function fetchVoucherDetailsByLmsId(
  lmsProductId: string,
  preview: boolean
): Promise<ProductDetails | undefined> {
  const byCode = await fetchProductDetailsFromCmsByFilters(
    ProductType.digital_voucher,
    { code: { $eq: lmsProductId } },
    preview
  );
  if (byCode) {
    return byCode;
  }

  return fetchProductDetailsFromCmsByFilters(
    ProductType.digital_voucher,
    { sku: { $eq: lmsProductId } },
    preview
  );
}

/** Order-history voucher modal: published first, then draft; uuid first, then LMS code. */
export async function getVoucherProductDetails(options: {
  uuid?: string;
  lmsProductId?: string;
}): Promise<ProductDetails | undefined> {
  const uuid = options.uuid?.trim();
  const lmsProductId = options.lmsProductId?.trim();

  if (uuid) {
    const published = await getProductDetails(ProductType.digital_voucher, uuid, {
      preview: false,
    });
    if (published) {
      return published;
    }

    const draft = await getProductDetails(ProductType.digital_voucher, uuid, { preview: true });
    if (draft) {
      return draft;
    }
  }

  if (lmsProductId) {
    const published = await fetchVoucherDetailsByLmsId(lmsProductId, false);
    if (published) {
      return published;
    }

    return fetchVoucherDetailsByLmsId(lmsProductId, true);
  }

  return undefined;
}

interface EdgeRewardsHomeResponse {
  data: {
    attributes: {
      EdgeRewardsHome: Array<{
        id: string;
        __component: string;
      }>;
    };
  };
}

export async function getRewardsHomeData(): Promise<RewardsHomeData | undefined> {
  return withCmsCache("rewards-home", async () => {
    // Strapi v5: use 'on' fragment API for polymorphic dynamic zones
    // Matches the verified working curl populate structure
    const params = {
      populate: {
        EdgeRewardsHome: {
          on: {
            "header-components.header": {
              populate: {
                logo: true,
                bgImage: true,
                subLogo: true,
              },
            },
            "banner-components.banner": {
              populate: {
                image: true,
              },
            },
            "category-component.category-tile": {
              populate: {
                image: true,
                CategoryRC: { populate: { image: true } },
              },
            },
            "category-component.category-component": {
              populate: {
                image: true,
              },
            },
            "carousel-component.rush-hour-tile": {
              populate: {
                image: true,
                bgImage: true,
                products: {
                  populate: {
                    primaryImage: true,
                    price: true,
                    brands: true,
                    categories: true,
                  },
                },
              },
            },
            "brand-components.brand-section": {
              populate: {
                BrandMain: { populate: { image: true } },
              },
            },
            "brand-components.brand-tile": {
              populate: { image: true },
            },
          },
        },
      },
    };

    const response = await axiosClient.get<any, AxiosResponse<any>>(CmsPaths.REWARDS_HOME_PATH, {
      params,
      paramsSerializer,
    });

    const responseData = response.data?.data;
    const components = responseData?.EdgeRewardsHome;

    if (!components) {
      console.error(
        "[getRewardsHomeData] No EdgeRewardsHome components found in response. Response keys:",
        Object.keys(response.data?.data || {})
      );
      return undefined;
    }

    // Collect top-level components directly
    let header: any = undefined;
    let categoryTile: any = undefined;
    let brandSection: any = undefined;
    let footer: any = undefined;
    let subBanner: any = undefined;

    // There can be multiple carousel-component.rush-hour-tile entries.
    const carousels: any[] = [];

    for (const c of components) {
      if ((c as { isActive?: boolean }).isActive === false) {
        continue;
      }

      switch (c.__component) {
        case "header-components.header":
          header = header ?? c;
          break;
        case "category-component.category-tile":
          categoryTile = categoryTile ?? c;
          break;
        case "brand-components.brand-section":
          brandSection = brandSection ?? c;
          break;
        case "footer-component.meta":
          footer = footer ?? c;
          break;
        case "sub-banner-components.sub-banner-rc":
          subBanner = subBanner ?? c;
          break;
        case "carousel-component.rush-hour-tile":
          carousels.push(c);
          break;
        default:
          break;
      }
    }

    // Identify specific carousels by header text
    let dealsOfTheWeek: any = undefined;
    let handpicked: any = undefined;

    for (const carousel of carousels) {
      const headerText = (carousel?.header || "").toString().trim().toLowerCase();
      if (!dealsOfTheWeek && (headerText.includes("deal") || headerText.includes("week"))) {
        dealsOfTheWeek = carousel;
      }
      if (!handpicked && headerText.includes("handpicked")) {
        handpicked = carousel;
      }
    }

    // Fallbacks if matching headers aren't found
    if (!dealsOfTheWeek) dealsOfTheWeek = carousels[0];
    if (!handpicked) handpicked = carousels.find((c) => c !== dealsOfTheWeek) || carousels[0];

    return {
      header,
      categoryTile,
      dealsOfTheWeek,
      brandSection,
      footer,
      carouselComponent: handpicked,
      subBanner,
    } as RewardsHomeData;
  });
}

export async function getVoucherOffersFromEdgeRewardsHome(): Promise<
  CategoryTileComponent | undefined
> {
  return withCmsCache("voucher-offers", async () => {
    // Strapi v5: use 'on' fragment API for polymorphic dynamic zones
    const params = {
      populate: {
        EdgeRewardsHome: {
          on: {
            "category-component.category-tile": {
              populate: {
                image: true,
                CategoryRC: { populate: { image: true } },
              },
            },
          },
        },
      },
    };

    // Use /api/edge-rewards-home to match the curl command exactly
    const edgeRewardsHomePath = CmsPaths.REWARDS_HOME_PATH;

    const response = await axiosClient.get<any, AxiosResponse<any>>(edgeRewardsHomePath, {
      params,
      paramsSerializer,
    });

    const responseData = response.data?.data;
    const components = responseData?.EdgeRewardsHome;

    if (!components) {
      return undefined;
    }

    // Find the category-tile component
    const categoryTile = components.find(
      (c: any) => c.__component === "category-component.category-tile"
    ) as unknown as CategoryTileComponent;

    return categoryTile;
  });
}

export interface VoucherPageContent {
  mainBannerImage: string;
  mobileBannerImage: string;
}

export async function getVoucherPageContent(): Promise<VoucherPageContent | undefined> {
  return withCmsCache("voucher-page", async () => {
    const response = await axiosClient.get<any>(voucherPagePath, {
      params: { populate: "*" },
      paramsSerializer,
    });

    const dataNode = response.data?.data;
    const attributes = Array.isArray(dataNode) ? (dataNode[0] ?? {}) : (dataNode ?? {});

    return {
      mainBannerImage: toCmsAbsoluteUrl(
        serverConfig().CMS_BASE_URL,
        mediaUrl(attributes.mainBannerImage)
      ),
      mobileBannerImage: toCmsAbsoluteUrl(
        serverConfig().CMS_BASE_URL,
        mediaUrl(attributes.mobileBannerImage)
      ),
    };
  });
}

export async function getLandingPageData(): Promise<ProcessedLandingPageData | undefined> {
  return withCmsCache(
    "landing-page",
    async () => {
      const params = {
        populate: {
          AxisLandingPage: {
            on: {
              "banner-components.banner": {
                populate: {
                  image: true,
                  gallery: true,
                  banners: {
                    populate: {
                      image1: true,
                      clients: true,
                    },
                  },
                },
              },
              "header-components.header": {
                populate: {
                  imageMedia: true,
                  bgImage: true,
                  logo: true,
                  subLogo: true,
                },
              },
              "category-component.category-tile": {
                populate: {
                  image: true,
                  CategoryRC: { populate: "*" },
                },
              },
              "carousel-component.rush-hour-tile": {
                fields: [
                  "isActive",
                  "header",
                  "subHeader",
                  "buttonName",
                  "buttonLink",
                  "dealText",
                  "bgColour",
                ],
                populate: {
                  image: true,
                  bgImage: true,
                  products: {
                    populate: {
                      price: true,
                      primaryImage: true,
                      brands: true,
                    },
                  },
                },
              },
              "future-components.future-deals": {
                populate: {
                  primaryImage: true,
                  products: {
                    populate: {
                      price: true,
                      primaryImage: true,
                      brands: true,
                    },
                  },
                },
              },
              "footer-components.footer-support": {
                populate: {
                  FooterQuickLinks: { populate: "*" },
                },
              },
              "menu-components.menu-rc": {
                populate: { iconImage: true },
              },
              "search-components.search": {
                populate: { iconImage: true },
              },
              "brand-components.brand-section": { populate: "*" },
              "brand-components.brand-tile": { populate: "*" },
              "category-component.category-component": { populate: "*" },
              "footer-components.contact-us": { populate: "*" },
              "footer-components.footer-support-component": { populate: "*" },
              "footer-components.footer": { populate: "*" },
              "footer-components.powered-by": { populate: "*" },
              "future-components.future-repeatable": { populate: "*" },
              "future-components.price-range": { populate: "*" },
              "menu-components.menu": { populate: "*" },
              "search-components.brand": { populate: "*" },
              "search-components.category": { populate: "*" },
              "search-components.points": { populate: "*" },
              "search-components.search-box": { populate: "*" },
              "search-components.search-main": { populate: "*" },
              "search-components.search-menu": { populate: "*" },
              "search-components.search-rcl": { populate: "*" },
              "sub-banner-components.sub-banner-rc": { populate: "*" },
              "sub-banner-components.sub-banner": { populate: "*" },
              "footer-components.meta": { populate: "*" },
              "footer-components.privacy-policy": { populate: "*" },
              "footer-components.terms-and-condition": { populate: "*" },
            },
          },
        },
      };

      const response = await axiosClient.get<any>(landingPagePath, {
        params,
        paramsSerializer,
        headers: {
          "x-request-type": "common",
        },
      });

      const responseData = response.data?.data;
      const axisLandingPage = responseData?.AxisLandingPage;

      if (!axisLandingPage) {
        return undefined;
      }

      const curatedComponents = axisLandingPage.filter(
        (c: any) => c.__component === "carousel-component.rush-hour-tile"
      ) as RushHourTileComponent[];

      const lmsProductIds = curatedComponents
        .flatMap((c) => unwrapRelation(c.products))
        .map((p: any) => {
          const a = p ?? {};
          const lmsId = (a?.code ?? "").toString().trim();
          return lmsId || undefined;
        })
        .filter((id): id is string => !!id);

      const uniqueLmsProductIds = Array.from(new Set(lmsProductIds));
      const lmsPriceStockInfo = uniqueLmsProductIds.length
        ? await getLmsProductsInfo(uniqueLmsProductIds)
        : [];
      const lmsInfoByProductId = keyBy(lmsPriceStockInfo, (it) => it.productId);

      const processedData: ProcessedLandingPageData = {
        bannerComponents: [],
        curatedCarousels: [],
      };

      axisLandingPage.forEach((component: any) => {
        // Respect CMS-driven visibility at component level.
        if ((component as { isActive?: boolean }).isActive === false) {
          return;
        }

        if (component.__component === "header-components.header") {
          processedData.header = processHeaderComponent(component as HeaderComponent);
        } else if (component.__component === "banner-components.banner") {
          const bannerComponent = component as BannerComponent;
          const processedBanner = processBannerComponent(bannerComponent);
          processedData.bannerComponents!.push(processedBanner);
        } else if (component.__component === "category-component.category-tile") {
          const categoryTile = processLandingCategoryTile(
            component as LandingCategoryTileComponent
          );
          if (categoryTile) {
            processedData.categoryTile = categoryTile;
          }
        } else if (component.__component === "carousel-component.rush-hour-tile") {
          const curated = processCuratedCarousel(
            component as RushHourTileComponent,
            lmsInfoByProductId
          );
          if (curated) {
            if (curated.header === "Notification") {
              processedData.notification = curated;
            } else {
              processedData.curatedCarousels!.push(curated);
            }
          }
        } else if (component.__component === "footer-components.footer-support") {
          const footerSupport = processFooterSupport(component as FooterSupportComponent);
          if (footerSupport) {
            processedData.footerSupport = footerSupport;
          }
        } else if (component.__component === "footer-components.meta") {
          const footerSupport = processFooterMeta(component as FooterMetaComponent);
          if (footerSupport) {
            processedData.footerSupport = {
              ...processedData.footerSupport,
              ...footerSupport,
              quickLinks: processedData.footerSupport?.quickLinks ?? [],
            };
          }
        }
      });

      return processedData;
    },
    {
      refreshStale: async (stale) => (stale ? refreshLmsOnLandingPage(stale) : stale),
    }
  );
}

export interface ContactUsContent {
  html: string;
}

export interface PrivacyPolicyContent {
  html: string;
}

export interface TermsAndConditionsContent {
  html: string;
}

export interface FaqItem {
  question: string;
  answer?: string;
  answerList?: string[];
}

export interface FaqCategory {
  name: string;
  nameIsHtml?: boolean;
  questions: FaqItem[];
}

export interface FaqContent {
  title: string;
  items: FaqItem[];
  categories?: FaqCategory[];
}

interface FaqGeneralQuestion {
  id?: number;
  Question?: string;
  Answer?: string;
  RelatedLinks?: unknown;
}

interface FaqDocCategory {
  id?: number;
  name?: string;
  slug?: string;
  Questions?: FaqGeneralQuestion[];
  GeneralQuestions?: FaqGeneralQuestion[];
}

interface FaqDocDataEntry {
  id?: number;
  documentId?: string;
  slug?: string;
  title?: string;
  Categories?: FaqDocCategory[];
  GeneralQuestions?: FaqGeneralQuestion[];
}

function pickFirstNonEmptyString(...candidates: unknown[]): string {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  return "";
}

/**
 * Normalizes FAQ question rows from Strapi.
 */
function mapGeneralQuestionsToItems(generalQuestions: unknown[] | undefined): FaqItem[] {
  if (!Array.isArray(generalQuestions) || generalQuestions.length === 0) return [];

  return generalQuestions
    .map((raw) => {
      const attrs = (raw ?? {}) as Record<string, unknown>;

      const question = pickFirstNonEmptyString(
        attrs.Question,
        attrs.question,
        attrs.title,
        attrs.Title,
        attrs.heading,
        attrs.Header,
        attrs.text,
        attrs.Text
      );
      const rawAnswer = pickFirstNonEmptyString(
        attrs.Answer,
        attrs.answer,
        attrs.body,
        attrs.Body,
        attrs.content,
        attrs.Content,
        attrs.description,
        attrs.Description
      );
      if (!question) return null;

      const lines = rawAnswer
        ? rawAnswer
            .split(/\n/)
            .map((s) => s.replace(/^["\s,]+|["\s,]+$/g, "").trim())
            .filter(Boolean)
        : [];
      const hasMultipleLines = lines.length > 1;
      const answerList = hasMultipleLines ? lines : undefined;
      const answer = hasMultipleLines ? undefined : rawAnswer || undefined;

      const item: FaqItem = { question };
      if (answer) item.answer = answer;
      if (answerList && answerList.length > 0) item.answerList = answerList;
      return item;
    })
    .filter((item): item is FaqItem => item != null);
}

function parseFaqApiResponse(rawData: unknown, slug: string = "faq-doc"): FaqContent {
  const fallback: FaqContent = { title: "Frequently Asked Questions", items: [] };

  const data = (rawData as { data?: FaqDocDataEntry[] })?.data;
  if (!Array.isArray(data) || data.length === 0) return fallback;

  const desiredSlug = (slug ?? "").toString().trim();
  const desiredSlugLower = desiredSlug.toLowerCase();

  // Prefer exact match, then case-insensitive match. If still not found,
  // fall back to the first entry so UI doesn't show "noContent" when CMS
  // returns data but the requested slug is different from expectations.
  const entry =
    data.find((d) => d.slug === desiredSlug) ??
    data.find((d) => (d.slug ?? "").toString().toLowerCase() === desiredSlugLower) ??
    data[0];
  if (!entry) return fallback;

  const attrs = entry as Record<string, unknown>;
  if (!attrs) return fallback;

  const title =
    typeof attrs.title === "string" && attrs.title.trim()
      ? attrs.title.trim()
      : "Frequently Asked Questions";

  const topLevelQuestions = mapGeneralQuestionsToItems(
    (attrs.GeneralQuestions ?? attrs.generalQuestions) as unknown[] | undefined
  );

  const rawCategories = (attrs.Categories ?? attrs.categories) as unknown[] | undefined;
  if (Array.isArray(rawCategories) && rawCategories.length > 0) {
    const categories: FaqCategory[] = rawCategories
      .map((rawCat): FaqCategory | null => {
        const catAttrs = (rawCat ?? {}) as Record<string, unknown>;

        const name = pickFirstNonEmptyString(
          catAttrs.name,
          catAttrs.Name,
          catAttrs.title,
          catAttrs.Title,
          catAttrs.label,
          catAttrs.Label,
          catAttrs.header,
          catAttrs.Header
        );
        if (!name) return null;
        const questions = mapGeneralQuestionsToItems(
          (catAttrs.Questions ??
            catAttrs.questions ??
            catAttrs.GeneralQuestions ??
            catAttrs.generalQuestions) as unknown[] | undefined
        );
        const explicitNameIsHtml =
          catAttrs.nameIsHtml === true ||
          catAttrs.nameIsHTML === true ||
          catAttrs.NameIsHtml === true;
        const nameIsHtml = explicitNameIsHtml || /<[a-z][\s\S]*>/i.test(name);
        return { name, ...(nameIsHtml && { nameIsHtml: true }), questions };
      })
      .filter((c): c is FaqCategory => c != null);

    return {
      title,
      items: topLevelQuestions,
      ...(categories.length > 0 && { categories }),
    };
  }

  return { title, items: topLevelQuestions };
}

export async function getFaqDocs(slug: string = "faq-doc"): Promise<FaqContent> {
  try {
    return await withCmsCache(buildCmsCacheKey("faq", { slug }), async () => {
      // Call the CMS exactly like the curl you shared.
      // The endpoint returns ALL FAQ docs; we then pick the right one via `parseFaqApiResponse`.
      const url =
        `${faqDocsPath}?populate[mainImage]=true` +
        `&populate[Categories][populate][Questions]=true` +
        `&populate[GeneralQuestions]=true` +
        `&populate[client]=true` +
        `&populate[channel]=true`;

      const tokensToTry = Array.from(
        new Set(
          [serverConfig().CMS_VOUCHER_AUTH_TOKEN, serverConfig().CMS_PRODUCTS_AUTH_TOKEN].filter(
            Boolean
          )
        )
      );

      let lastContent: FaqContent | undefined;
      for (const token of tokensToTry) {
        const response = await axiosClient.get(url, {
          paramsSerializer,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const content = parseFaqApiResponse(response.data, slug);
        lastContent = content;

        const hasAnyQuestions =
          content.items.length > 0 ||
          (content.categories ?? []).some((c) => (c.questions ?? []).length > 0);

        if (hasAnyQuestions) return content;
      }

      return lastContent ?? { title: "Frequently Asked Questions", items: [] };
    });
  } catch {
    return { title: "Frequently Asked Questions", items: [] };
  }
}

export async function getContactUsContent(): Promise<ContactUsContent | undefined> {
  return withCmsCache("contact-us", async () => {
    const pathToUse = landingPagePath;

    const params = {
      populate: {
        AxisLandingPage: {
          on: {
            "footer-components.contact-us": { populate: "*" },
          },
        },
      },
    };

    const response = await axiosClient.get<any>(pathToUse, {
      params,
      paramsSerializer,
      headers: {
        "x-request-type": "common",
      },
    });

    const responseData = response.data?.data;
    const attributes = responseData;
    if (!attributes) {
      return undefined;
    }

    const axisLandingPage = attributes.AxisLandingPage;
    if (!axisLandingPage || !Array.isArray(axisLandingPage)) {
      return undefined;
    }

    const contactUsComponent = (axisLandingPage as Array<Record<string, unknown>>).find(
      (c) => c.__component === "footer-components.contact-us"
    );

    if (!contactUsComponent) {
      return undefined;
    }

    const html =
      (contactUsComponent.contactUs as string) ??
      (contactUsComponent.body as string) ??
      (contactUsComponent.content as string) ??
      (contactUsComponent.html as string) ??
      (contactUsComponent.description as string);

    if (typeof html === "string" && html.trim().length > 0) {
      return { html: html.trim() };
    }

    return undefined;
  });
}

export async function getPrivacyPolicyContent(): Promise<PrivacyPolicyContent | undefined> {
  return withCmsCache("privacy-policy", async () => {
    const pathToUse = landingPagePath;

    const params = {
      populate: {
        AxisLandingPage: {
          on: {
            "footer-components.privacy-policy": { populate: "*" },
          },
        },
      },
    };

    const response = await axiosClient.get<any>(pathToUse, {
      params,
      paramsSerializer,
      headers: {
        "x-request-type": "common",
      },
    });

    const responseData = response.data?.data;
    const attributes = responseData;
    if (!attributes) {
      return undefined;
    }

    const axisLandingPage = attributes.AxisLandingPage;
    if (!axisLandingPage || !Array.isArray(axisLandingPage)) {
      return undefined;
    }

    const privacyComponent = (axisLandingPage as Array<Record<string, unknown>>).find(
      (c) => c.__component === "footer-components.privacy-policy"
    );

    if (!privacyComponent) {
      return undefined;
    }

    const html =
      (privacyComponent.privacyPolicy as string) ??
      (privacyComponent.body as string) ??
      (privacyComponent.content as string) ??
      (privacyComponent.html as string) ??
      (privacyComponent.description as string);

    if (typeof html === "string" && html.trim().length > 0) {
      return { html: html.trim() };
    }

    return undefined;
  });
}

export async function getTermsAndConditionsContent(): Promise<
  TermsAndConditionsContent | undefined
> {
  return withCmsCache("terms-and-conditions", async () => {
    const pathToUse = landingPagePath;

    const params = {
      populate: {
        AxisLandingPage: {
          on: {
            "footer-components.terms-and-condition": { populate: "*" },
          },
        },
      },
    };

    const response = await axiosClient.get<any>(pathToUse, {
      params,
      paramsSerializer,
      headers: {
        "x-request-type": "common",
      },
    });

    const responseData = response.data?.data;
    const attributes = responseData;
    if (!attributes) {
      return undefined;
    }

    const axisLandingPage = attributes.AxisLandingPage;
    if (!axisLandingPage || !Array.isArray(axisLandingPage)) {
      return undefined;
    }

    const termsComponent = (axisLandingPage as Array<Record<string, unknown>>).find(
      (c) =>
        c.__component === "footer-components.terms-and-condition" ||
        c.__component === "footer-components.termsAndCondition"
    );

    if (!termsComponent) {
      return undefined;
    }

    const html =
      (termsComponent.termsAndCondition as string) ??
      (termsComponent.body as string) ??
      (termsComponent.content as string) ??
      (termsComponent.html as string) ??
      (termsComponent.description as string);

    if (typeof html === "string" && html.trim().length > 0) {
      return { html: html.trim() };
    }

    return undefined;
  });
}

function processHeaderComponent(header: HeaderComponent): SimplifiedHeader {
  const icons: SimplifiedIcon[] =
    header.Icon?.map((icon) => ({
      name: icon.IconName,
      link: icon.IconLink,
      imageUrl: mediaUrl(icon.IconImage),
    })) ?? [];

  return {
    title: header.title,
    subTitle: header.subTitle,
    logoUrl: mediaUrl(header.logo),
    imageMediaUrl: mediaUrl(header.imageMedia),
    imagePath: header.imagePath ?? undefined,
    imageHowerLink: header.imageHowerLink ?? undefined,
    subLogoUrl: mediaUrl(header.subLogo) || undefined,
    bgImageUrl: mediaUrl(header.bgImage) || undefined,
    icons,
  };
}

function processCuratedCarousel(
  component: RushHourTileComponent,
  lmsInfoByProductId: Record<string, LmsProductInfo>
): SimplifiedCuratedCarousel | undefined {
  const productsData: any[] = unwrapRelation(component.products);

  const hasHeaderText = !!component.header?.trim() || !!component.subHeader?.trim();

  if (productsData.length === 0 && !component.dealText && !hasHeaderText) {
    return undefined;
  }

  const products: SimplifiedCuratedProduct[] = productsData.reduce<SimplifiedCuratedProduct[]>(
    (acc, product) => {
      const attrs = unwrapEntity<any>(product);

      if (!attrs) {
        return acc;
      }

      const imageUrl = mediaUrl(attrs.primaryImage) || undefined;

      const brandsArray = unwrapRelation(attrs.brands);
      const firstBrandObj = brandsArray[0];
      const firstBrand = firstBrandObj?.name ?? undefined;

      const cmsPrice = attrs.price ?? undefined;
      const cmsPriceValue = cmsPrice?.sellingPrice ?? cmsPrice?.mrp ?? undefined;

      const lmsProductId = ((attrs as any).code ?? "").toString().trim() || undefined;
      const lmsProductInfo = lmsProductId ? lmsInfoByProductId[lmsProductId] : undefined;

      const price = lmsProductInfo?.mrp ?? cmsPriceValue ?? undefined;

      const categoriesArray = unwrapRelation(attrs.categories);
      const firstCat = categoriesArray[0];
      const categorySlug = firstCat?.slug ?? attrs.category ?? "";

      const curatedProduct: SimplifiedCuratedProduct = {
        id: product.id,
        name: attrs.displayName || attrs.name || "",
        slug: attrs.slug ?? undefined,
        sku: attrs.sku ?? undefined,
        productId: attrs.productId ?? undefined,
        lmsProductId,
        brand: firstBrand,
        imageUrl,
        price: price ?? undefined,
        currencySymbol: cmsPrice?.symbol ?? undefined,
        productType: attrs.productType ?? undefined,
        termsHtml: attrs.terms ?? undefined,
        redeemType: attrs.redeemType ?? undefined,
        category: categorySlug,
        lmsProductInfo: lmsProductInfo,
      };

      acc.push(curatedProduct);
      return acc;
    },
    []
  );

  const bgImageUrl = mediaUrl(component.bgImage) || undefined;

  return {
    id: component.id,
    isActive: component.isActive,
    header: component.header,
    subHeader: component.subHeader,
    buttonName: component.buttonName,
    buttonLink: component.buttonLink,
    sideText: null,
    bgImageUrl,
    bgColour: component.bgColour ?? null,
    dealText: component.dealText ?? null,
    products,
  } satisfies SimplifiedCuratedCarousel;
}

function processBannerComponent(banner: BannerComponent): SimplifiedBannerCarousel {
  const bannersData: any[] = unwrapRelation(banner.banners);

  const banners: SimplifiedBanner[] = bannersData
    .filter((bannerData) => {
      return bannerData?.isActive;
    })
    .map((bannerData) => {
      const attributes = unwrapEntity<any>(bannerData);

      const image1Array = unwrapRelation(attributes.image1);
      const primaryImage = image1Array[0];
      const primaryImageUrl = primaryImage?.url ?? "";

      const image2Array = unwrapRelation(attributes.image2);
      const mobileImage = image2Array[0];
      const mobileImageUrl = mobileImage?.url ?? undefined;

      return {
        id: bannerData.id,
        name: attributes.name,
        header: attributes.header,
        subHeader: attributes.subHeader,
        sideText: attributes.sideText,
        buttonText: attributes.buttonText,
        buttonLink: attributes.buttonLink,
        imageUrl: primaryImageUrl,
        mobileImageUrl,
        isActive: attributes.isActive,
      };
    });

  const galleryArray: any[] = unwrapRelation(banner.gallery);
  const galleryImages = galleryArray
    .map((img: any) => img?.url)
    .filter((url): url is string => !!url);
  const mobileImageUrl = galleryImages[0];

  return {
    id: banner.id,
    __component: banner.__component,
    isActive: banner.isActive,
    name: banner.name,
    type: banner.type,
    buttonText: banner.buttonText,
    sideText: banner.sideText ?? undefined,
    header: banner.header ?? undefined,
    subHeader: banner.subHeader ?? undefined,
    imageUrl: mediaUrl(banner.image),
    mobileImageUrl,
    galleryImages,
    banners,
  };
}

function processLandingCategoryTile(
  component: LandingCategoryTileComponent
): SimplifiedCategoryTile | undefined {
  const rawCategories = component.CategoryRC ?? [];

  if (!rawCategories.length) {
    return undefined;
  }

  const categories = rawCategories.reduce<SimplifiedCategory[]>((acc, category) => {
    const label = category.header?.trim();
    const imageUrl = mediaUrl(category.image) || undefined;

    if (!label || !imageUrl) {
      return acc;
    }

    acc.push({
      id: category.id,
      label,
      link: category.imageLink ?? undefined,
      imageUrl,
    });

    return acc;
  }, []);

  if (!categories.length) {
    return undefined;
  }

  const extraFields = component as unknown as Record<string, unknown>;

  return {
    isActive: component.isActive,
    header: pickFirstNonEmptyString(component.header, extraFields.Header) || undefined,
    subHeader:
      pickFirstNonEmptyString(component.subHeader, extraFields.SubHeader, extraFields.subheader) ||
      undefined,
    categories,
  } satisfies SimplifiedCategoryTile;
}

function processFooterSupport(
  component: FooterSupportComponent
): SimplifiedFooterSupport | undefined {
  const quickLinks = component.FooterQuickLinks ?? [];

  if (!quickLinks.length) {
    return undefined;
  }

  // Find copyright text (link with null hyperLink that contains "Copyright")
  const copyrightLink = quickLinks.find(
    (link) => link.hyperLink === null && link.name.toLowerCase().includes("copyright")
  );

  return {
    quickLinks: quickLinks,
    copyrightText: copyrightLink?.name,
  } satisfies SimplifiedFooterSupport;
}

function processFooterMeta(
  component: FooterMetaComponent
): Partial<SimplifiedFooterSupport> | undefined {
  const metaData = component.data;
  if (!metaData) {
    return undefined;
  }

  return {
    bankLogo: {
      logo: metaData.BankLogo?.logo ?? undefined,
      redirectionUrl: metaData.BankLogo?.redirectionUrl ?? undefined,
    },
    openEdgeRewardLogo: {
      logo: metaData.OpenEdgeRewardLogo?.logo ?? undefined,
      redirectionUrl: metaData.OpenEdgeRewardLogo?.redirectionUrl ?? undefined,
    },
    links: metaData.links ?? undefined,
    copyrightTextLink: metaData.copyrightTextLink ?? undefined,
  };
}

// Utility function to get the best image URL based on desired size
export function getBestImageUrl(
  imageData: ImageData | any,
  preferredSize: "thumbnail" | "small" | "medium" | "large" = "medium"
): string {
  return mediaBestFormatUrl(imageData, preferredSize);
}

// Simplified Handpicked data specifically for the HandPickedCarousel component
export async function getHandpickedCarouselSimplified(): Promise<
  | {
      header: string;
      productBgColour: string | null;
      products: Array<{
        id: number;
        name: string;
        price: number | null;
        currency: string | null;
        symbol: string | null;
        imageUrl: string;
        uuid: string;
        slug: string;
        category: string;
        lmsProductInfo?: LmsProductInfo;
      }>;
    }
  | undefined
> {
  return withCmsCache(
    "handpicked-carousel",
    async () => {
      const rewardsHome = await getRewardsHomeData();
      if (!rewardsHome) return undefined;

      const comp: any = rewardsHome.carouselComponent;
      if (!comp) return undefined;

      const header = (comp?.header || "Handpicked for you").toString().trim();

      function selectBestImage(formats: any, fallbackUrl?: string): string | undefined {
        if (!formats) return fallbackUrl;
        return (
          formats?.medium?.url ||
          formats?.large?.url ||
          formats?.small?.url ||
          formats?.thumbnail?.url ||
          fallbackUrl
        );
      }

      const rawProducts = unwrapRelation(comp?.products) as any[];

      const lmsProductIds = rawProducts
        .map((p: any) => {
          const a = p ?? {};
          return ((a as any)?.code ?? "").toString().trim();
        })
        .filter((id: string) => !!id);
      const uniqueLmsProductIds = Array.from(new Set(lmsProductIds));
      const lmsPriceStockInfo = uniqueLmsProductIds.length
        ? await getLmsProductsInfo(uniqueLmsProductIds)
        : [];
      const lmsInfoByProductId = keyBy(lmsPriceStockInfo, (it) => it.productId);

      const products = rawProducts
        .map((p: any) => {
          const a = p ?? {};
          const price = a?.price?.sellingPrice ?? a?.price?.mrp ?? null;
          const currency = a?.price?.currency ?? null;
          const symbol = a?.price?.symbol ?? null;
          const primaryAttrs = a?.primaryImage;
          const imageUrl = selectBestImage(primaryAttrs?.formats, primaryAttrs?.url);
          if (!imageUrl) return null;

          const categoriesArray = unwrapRelation(a?.categories);
          const firstCategory = categoriesArray[0];
          const category =
            firstCategory?.slug ??
            firstCategory?.attributes?.slug ??
            (typeof a?.category === "string" ? a.category : a?.category?.slug) ??
            "";

          // Get uuid (productId) and slug
          const uuid = a?.productId || p.id?.toString();
          const slug = a?.slug || "details";

          const lmsProductId = ((a as any)?.code ?? "").toString().trim() || undefined;
          const lmsProductInfo = lmsProductId ? lmsInfoByProductId[lmsProductId] : undefined;

          if (!lmsProductInfo) {
            return null;
          }

          return {
            id: p.id,
            name: a?.displayName || a?.name || "",
            price: (lmsProductInfo?.mrp ?? price) as any,
            currency,
            symbol,
            imageUrl,
            uuid,
            slug,
            category,
            lmsProductInfo,
          };
        })
        .filter(Boolean);

      return {
        header,
        productBgColour: comp?.productBgColour ?? null,
        products: products as any,
      };
    },
    {
      refreshStale: async (stale) => (stale ? refreshLmsOnHandpickedCarousel(stale) : stale),
    }
  );
}

export interface ExclusiveDealItem {
  id: number;
  name: string;
  image: string;
  redirectUrl?: string;
}

export interface ExclusiveDealsData {
  redeem: ExclusiveDealItem[];
  earn: ExclusiveDealItem[];
}

export async function getExclusiveDeals(
  populate: string = "*"
): Promise<ExclusiveDealsData | undefined> {
  return withCmsCache(buildCmsCacheKey("exclusive-deals", { populate }), async () => {
    const params = {
      populate,
    };

    const response = await axiosClient.get<any>(CmsPaths.EXCLUSIVE_DEALS_PATH, {
      params,
      paramsSerializer,
    });

    const data = response.data?.data;

    if (!data || !Array.isArray(data)) {
      return undefined;
    }

    // Map the data to our expected format
    const mapDealItems = (items: any[]): ExclusiveDealItem[] => {
      if (!Array.isArray(items)) return [];

      return items.map((item) => {
        const attrs = item ?? {};

        const imageUrl = mediaUrl(attrs.brandImage) || mediaUrl(attrs.image);

        const name = attrs.brandName || attrs.name || attrs.header || attrs.subHeader || "";

        return {
          id: item.id || attrs.id,
          name,
          image: imageUrl,
          redirectUrl: attrs.redirectUrl?.trim() || "",
        };
      });
    };

    // Filter deals by type: "REDEEM" or "EARN"
    const redeemData = data.filter((item: any) => {
      const attrs = item;
      const type = attrs?.type?.toUpperCase();
      return type === "REDEEM";
    });

    const earnData = data.filter((item: any) => {
      const attrs = item;
      const type = attrs?.type?.toUpperCase();
      return type === "EARN";
    });

    return {
      redeem: mapDealItems(redeemData),
      earn: mapDealItems(earnData),
    };
  });
}

export interface DealStoreCarouselData {
  data?: any;
  [key: string]: any;
}

function isDealStoreCarouselInDateRange(attrs: Record<string, unknown>): boolean {
  const startStr = attrs?.startDate as string | undefined;
  const endStr = attrs?.endDate as string | undefined;
  if (!startStr || !endStr) return false;
  const now = Date.now();
  const start = new Date(startStr).getTime();
  const end = new Date(endStr).getTime();
  return now >= start && now <= end;
}

/** Pick the carousel the store UI should render from a Strapi list (incl. drafts). */
function selectDealStoreCarousel(carousels: any[]): any | undefined {
  if (!Array.isArray(carousels) || carousels.length === 0) return undefined;
  if (carousels.length === 1) return carousels[0];

  const withAttrs = carousels.map((item) => ({
    item,
    attrs: unwrapEntity<Record<string, unknown>>(item),
  }));

  const active = withAttrs.filter(({ attrs }) => attrs.isActive !== false);
  const candidates = active.length > 0 ? active : withAttrs;

  const withDeals = candidates.filter(
    ({ attrs }) => unwrapRelation(attrs.current_deals).length > 0
  );
  const pool = withDeals.length > 0 ? withDeals : candidates;

  const inRange = pool.filter(({ attrs }) => isDealStoreCarouselInDateRange(attrs));
  if (inRange.length > 0) return inRange[0].item;

  return pool[0]?.item ?? carousels[0];
}

export async function getDealStoreCarousels(
  channelCode: string = "AXISEDGE"
): Promise<DealStoreCarouselData | undefined> {
  return withCmsCache(
    buildCmsCacheKey("deal-store-carousels", { channelCode, status: "draft" }),
    async () => {
      const params = {
        status: "draft",
        filters: {
          channel: {
            code: channelCode,
          },
        },
        // Strapi v5: use `true` for media fields (not "*" which causes 400),
        // and object syntax for nested populate (not array syntax)
        populate: {
          bgImage: true,
          frontImage: true,
          dealTypeImage: true,
          mliteDealTypeImage: true,
          counterImage: true,
          mliteBgImage: true,
          productBgImage: true,
          upcoming_deals: {
            populate: { price: true },
          },
          current_deals: {
            populate: { primaryImage: true, price: true, categories: true },
          },
        },
      };

      const response = await axiosClient.get<any>(CmsPaths.DEALS_OF_THE_WEEK_PATH, {
        params,
        paramsSerializer,
      });

      const rawPayload = response.data;
      const carousels = Array.isArray(rawPayload?.data) ? rawPayload.data : [];
      const selected = selectDealStoreCarousel(carousels);
      const payload = selected ? { ...rawPayload, data: [selected] } : rawPayload;

      // Enrich current deals with LMS price/stock info so UI can reliably render points.
      try {
        const firstItem = payload?.data?.[0];
        const attrs = firstItem;
        const currentDeals: any[] = unwrapRelation(attrs?.current_deals);

        const lmsProductIds = currentDeals
          .map((p: any) => {
            const a = p ?? {};
            const id = (a?.code ?? a?.productId ?? "").toString().trim();
            return id || undefined;
          })
          .filter((id): id is string => !!id);

        const uniqueLmsProductIds = Array.from(new Set(lmsProductIds));
        const lmsPriceStockInfo = uniqueLmsProductIds.length
          ? await getLmsProductsInfo(uniqueLmsProductIds)
          : [];
        const lmsInfoByProductId = keyBy(lmsPriceStockInfo, (it) => it.productId);

        currentDeals.forEach((p: any) => {
          const a = p;
          if (!a) return;

          const lmsProductId = (a?.code ?? a?.productId ?? "").toString().trim() || undefined;
          const lmsProductInfo = lmsProductId ? lmsInfoByProductId[lmsProductId] : undefined;
          if (!lmsProductInfo) {
            return;
          }

          // Attach for consumers that prefer lmsProductInfo.
          a.lmsProductInfo = lmsProductInfo;
        });
      } catch (e) {}

      return payload;
    },
    {
      refreshStale: async (stale) =>
        stale
          ? (refreshLmsOnDealStoreCarousels(
              stale as Record<string, unknown>
            ) as DealStoreCarouselData)
          : stale,
    }
  );
}

export async function getDealDetails(
  dealId: string | number,
  populate: string = "*"
): Promise<DealBrand | undefined> {
  return withCmsCache(buildCmsCacheKey("deal-details", { dealId, populate }), async () => {
    if (!dealId) {
      return undefined;
    }

    const params = {
      populate,
    };

    const response = await axiosClient.get<any>(CmsPaths.EXCLUSIVE_DEALS_PATH, {
      params,
      paramsSerializer,
    });

    const data = response.data?.data;

    if (!data || !Array.isArray(data)) {
      return undefined;
    }

    // Find the deal by ID (convert both to strings for comparison)
    const item = data.find((d: any) => String(d.id) === String(dealId));

    if (!item) {
      return undefined;
    }
    const attributes = item ?? {};

    const imageUrl =
      mediaUrl(attributes.brandImage) ||
      mediaUrl(attributes.media) ||
      mediaUrl(attributes.image) ||
      mediaUrl(attributes.heroImage) ||
      mediaUrl(attributes.banner);

    // Get name from various possible fields (brandName takes priority as per API)
    const name =
      attributes.brandName || attributes.name || attributes.header || attributes.subHeader || "";

    // Get description (can be null, empty, or contain just whitespace)
    const description = attributes.description?.trim() || attributes.subHeader?.trim() || "";
    const hasDescription = description && description !== "\n";

    // Get terms - using termsAndCondition (capital C) as per API response
    const terms =
      attributes.termsAndCondition || attributes.termsAndConditions || attributes.terms || "";

    // Get terms and conditions HTML (same as terms for now, can be separate field if needed)
    const termsAndConditionsHtml =
      attributes.termsAndConditionsHtml ||
      attributes.termsAndCondition ||
      attributes.termsAndConditions ||
      attributes.terms ||
      "";

    // Get type to determine tab
    const type = attributes.type?.toUpperCase();
    const tab = type === "EARN" ? ("earn" as const) : ("redeem" as const);

    // Get redirect URL (redirectUrl as per API response)
    const redirectUrl = attributes.redirectUrl || "";

    // Get various link fields for backwards compatibility
    const viewStoreUrl = redirectUrl;
    const buttonText = attributes.buttonText || "";

    // Get disclaimer - API returns it as a string, not an object
    const disclaimerString = attributes.disclaimer || "";
    const hasDisclaimer = disclaimerString && disclaimerString.trim() !== "";

    // Parse disclaimer into structured format for the UI
    const disclaimer = hasDisclaimer
      ? {
          content: disclaimerString,
        }
      : undefined;

    return {
      id: String(item.id || attributes.id),
      name: name,
      description: hasDescription ? description : undefined,
      logo: imageUrl,
      terms: terms,
      termsAndConditions: terms,
      termsAndConditionsHtml:
        typeof termsAndConditionsHtml === "string" ? termsAndConditionsHtml : "",
      viewStoreUrl: viewStoreUrl,
      ctaLink: viewStoreUrl,
      url: viewStoreUrl,
      buttonLink: viewStoreUrl,
      buttonText: buttonText,
      image: imageUrl,
      banner: mediaUrl(attributes.banner),
      heroImage: mediaUrl(attributes.heroImage),
      modalImage: mediaUrl(attributes.modalImage),
      tab: tab,
      disclaimer: disclaimer,
      redirectLink: redirectUrl,
      redirectUrl: redirectUrl,
    };
  });
}
