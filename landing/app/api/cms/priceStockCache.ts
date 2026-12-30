import { getRedisClient } from "@/app/api/redis";
import { LmsProductInfo, Product, ProductDetails } from "@/common/cmsEntities/productEntities";
import { omit } from "es-toolkit";
import { CurrencyType } from "@/apis/lms/entities";
import { unwrapEntity } from "@/lib/cms/strapiAdapter";
import { serverConfig } from "@/lib/serverConfig";

function redisHostForLog(): string {
  try {
    const url = serverConfig().REDIS_URL || "";
    return url.replace(/\/\/([^:@/]+):([^@/]+)@/, "//$1:***@") || "(missing REDIS_URL)";
  } catch {
    return "(serverConfig unavailable)";
  }
}

export async function getLmsProductsInfo(productIds: string[]): Promise<LmsProductInfo[]> {
  if (!productIds || productIds.length === 0) return [];

  const keyPrefix = "product_price_stock:";
  const keys = productIds.map((id) => keyPrefix + id);

  try {
    const redis = getRedisClient();

    const values = await Promise.all(keys.map((key) => redis.get(key)));

    const result: LmsProductInfo[] = [];
    const hits: string[] = [];
    const misses: string[] = [];
    const idMismatches: Array<{ keyId: string; jsonProductId: unknown }> = [];
    const parseFailures: string[] = [];

    for (let i = 0; i < keys.length; i++) {
      const keyId = productIds[i];
      const raw = values[i];
      if (typeof raw !== "string" || raw.length === 0) {
        misses.push(keyId);
        continue;
      }
      hits.push(keyId);
      try {
        const parsedObj = JSON.parse(raw);
        const finalObj = omit(parsedObj, ["stockCount"]) as LmsProductInfo;
        if (String(finalObj.productId ?? "") !== String(keyId)) {
          idMismatches.push({ keyId, jsonProductId: finalObj.productId });
        }
        result.push(finalObj);
      } catch {
        parseFailures.push(keyId);
      }
    }

    console.warn("[redis-product-lookup]", {
      redis: redisHostForLog(),
      requested: productIds.length,
      hits: hits.length,
      misses: misses.length,
      parsed: result.length,
      idMismatches: idMismatches.length,
      parseFailures: parseFailures.length,
      sampleRequestedKeys: keys.slice(0, 5),
      sampleHits: hits.slice(0, 5),
      sampleMisses: misses.slice(0, 10),
      sampleIdMismatches: idMismatches.slice(0, 5),
      sampleParsed: result.slice(0, 3).map((p) => ({
        productId: p.productId,
        isInStock: p.isInStock,
        isUnavailable: (p as { isUnavailable?: boolean }).isUnavailable,
        currencies: Object.keys(p.productCurrencies || {}),
      })),
    });

    return result;
  } catch (error) {
    console.error("[redis-product-lookup] Redis lookup failed", {
      redis: redisHostForLog(),
      requested: productIds.length,
      sampleKeys: keys.slice(0, 5),
      error: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
}

/**
 * In case `LmsProductInfo` is missing for some products coming from CMS, and we cannot hide
 * the missing products, we can mock `LmsProductInfo` with values computed from CMS Product itself.
 *
 * **IMPORTANT**: Marked `isUnavailable` so listing UI can show a non-clickable buffer card.
 */
export function mockMissingLmsProductInfo(
  product: Omit<Product | ProductDetails, "lmsProductInfo">
): LmsProductInfo {
  const DEFAULT_PRICE_TO_POINTS_MULTIPLIER = 5;

  const rawPrice = product.price as unknown;
  let price = 0;
  if (typeof rawPrice === "number" && Number.isFinite(rawPrice)) {
    price = rawPrice;
  } else if (rawPrice && typeof rawPrice === "object" && "mrp" in rawPrice) {
    const mrp = (rawPrice as { mrp?: unknown }).mrp;
    if (typeof mrp === "number" && Number.isFinite(mrp)) price = mrp;
  }

  const vendorId =
    typeof product.seller === "string" && product.seller
      ? product.seller
      : unwrapEntity<any>(product.seller)?.code || "Unknown";

  const pointsValue = price * DEFAULT_PRICE_TO_POINTS_MULTIPLIER;
  return {
    productId: product.productId,
    vendorId,
    mrp: price,
    isInStock: false,
    isUnavailable: true,
    productCurrencies: {
      [CurrencyType.Points]: {
        productId: product.productId,
        currencyType: CurrencyType.Points,
        productCurrencyValue: pointsValue,
        minCurrencyValue: pointsValue,
      },
      [CurrencyType.EDGEMiles]: {
        productId: product.productId,
        currencyType: CurrencyType.EDGEMiles,
        productCurrencyValue: price,
        minCurrencyValue: price,
      },
    },
  };
}
