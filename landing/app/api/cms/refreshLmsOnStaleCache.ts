import { keyBy } from "es-toolkit";
import { getLmsProductsInfo } from "@/app/api/cms/priceStockCache";
import { ListResponse } from "@/common/cmsEntities/commonEntities";
import {
  ProcessedLandingPageData,
  SimplifiedCuratedCarousel,
  SimplifiedCuratedProduct,
} from "@/common/cmsEntities/landingPageEntities";
import { LmsProductInfo, Product, ProductDetails } from "@/common/cmsEntities/productEntities";

async function lmsInfoByProductId(productIds: string[]): Promise<Record<string, LmsProductInfo>> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  if (!uniqueIds.length) return {};
  const infos = await getLmsProductsInfo(uniqueIds);
  return keyBy(infos, (it) => it.productId);
}

function resolveLmsProductId(item: {
  productId?: string | null;
  lmsProductId?: string | null;
  code?: string | null;
}): string | undefined {
  const fromLms = item.lmsProductId?.toString().trim();
  if (fromLms) return fromLms;
  const fromProductId = item.productId?.toString().trim();
  if (fromProductId) return fromProductId;
  const fromCode = item.code?.toString().trim();
  if (fromCode) return fromCode;
  return undefined;
}

export async function refreshLmsOnProductList(
  response: ListResponse<Product>
): Promise<ListResponse<Product>> {
  const productIds = response.data.map((p) => p.productId).filter(Boolean);
  const lmsMap = await lmsInfoByProductId(productIds);

  const data = response.data.map((product) => {
    const lmsProductInfo = lmsMap[product.productId];
    if (!lmsProductInfo) return product;
    return { ...product, lmsProductInfo };
  });

  const sorted = [...data].sort((a, b) => {
    const aInStock = a.lmsProductInfo?.isInStock ? 1 : 0;
    const bInStock = b.lmsProductInfo?.isInStock ? 1 : 0;
    return bInStock - aInStock;
  });

  return { ...response, data: sorted };
}

export async function refreshLmsOnProductDetails(details: ProductDetails): Promise<ProductDetails> {
  const lmsMap = await lmsInfoByProductId([details.productId]);
  const lmsProductInfo = lmsMap[details.productId];
  if (!lmsProductInfo) return details;
  return { ...details, lmsProductInfo };
}

function refreshCuratedProducts(
  products: SimplifiedCuratedProduct[],
  lmsMap: Record<string, LmsProductInfo>
): SimplifiedCuratedProduct[] {
  return products.map((product) => {
    const lmsProductId = resolveLmsProductId(product);
    if (!lmsProductId) return product;

    const lmsProductInfo = lmsMap[lmsProductId];
    if (!lmsProductInfo) return product;

    return {
      ...product,
      lmsProductId,
      lmsProductInfo,
      price: lmsProductInfo.mrp ?? product.price,
    };
  });
}

function collectCuratedProductIds(carousel?: SimplifiedCuratedCarousel): string[] {
  if (!carousel?.products?.length) return [];
  return carousel.products.map((p) => resolveLmsProductId(p)).filter((id): id is string => !!id);
}

export async function refreshLmsOnLandingPage(
  landing: ProcessedLandingPageData
): Promise<ProcessedLandingPageData> {
  const productIds = [
    ...collectCuratedProductIds(landing.notification),
    ...(landing.curatedCarousels ?? []).flatMap((c) => collectCuratedProductIds(c)),
  ];

  const lmsMap = await lmsInfoByProductId(productIds);

  const refreshCarousel = (carousel: SimplifiedCuratedCarousel): SimplifiedCuratedCarousel => ({
    ...carousel,
    products: refreshCuratedProducts(carousel.products, lmsMap),
  });

  return {
    ...landing,
    notification: landing.notification ? refreshCarousel(landing.notification) : undefined,
    curatedCarousels: landing.curatedCarousels?.map(refreshCarousel),
  };
}

export async function refreshLmsOnHandpickedCarousel(carousel: {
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
}): Promise<typeof carousel> {
  const productIds = carousel.products
    .map((p) => p.lmsProductInfo?.productId)
    .filter((id): id is string => !!id);

  const lmsMap = await lmsInfoByProductId(productIds);

  const products = carousel.products.map((product) => {
    const lmsProductId = product.lmsProductInfo?.productId;
    if (!lmsProductId) return product;

    const lmsProductInfo = lmsMap[lmsProductId];
    if (!lmsProductInfo) return product;

    return {
      ...product,
      price: (lmsProductInfo.mrp ?? product.price) as number | null,
      lmsProductInfo,
    };
  });

  return { ...carousel, products };
}

export async function refreshLmsOnDealStoreCarousels(
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const data = payload?.data;
  if (!Array.isArray(data) || !data.length) return payload;

  const firstItem = data[0] as Record<string, unknown>;
  const attrs = firstItem;
  const currentDeals = attrs?.current_deals;
  if (!Array.isArray(currentDeals) || !currentDeals.length) return payload;

  const productIds = currentDeals
    .map((p: Record<string, unknown>) => {
      const a = p ?? {};
      return ((a.code ?? a.productId ?? "") as string).toString().trim() || undefined;
    })
    .filter((id): id is string => !!id);

  const lmsMap = await lmsInfoByProductId(productIds);

  const refreshedDeals = currentDeals.map((p: Record<string, unknown>) => {
    const a = p ?? {};
    const lmsProductId = ((a.code ?? a.productId ?? "") as string).toString().trim() || undefined;
    if (!lmsProductId) return p;

    const lmsProductInfo = lmsMap[lmsProductId];
    if (!lmsProductInfo) return p;

    return { ...a, lmsProductInfo };
  });

  const refreshedFirst = { ...firstItem, current_deals: refreshedDeals };
  return { ...payload, data: [refreshedFirst, ...data.slice(1)] };
}
