import type { ApiObject } from "@rudderstack/analytics-js";
import { CurrencyType } from "@/apis/lms/entities";
import { amsTrack } from "@/lib/analytics/ams";
import { LmsProductInfo } from "@/common/cmsEntities/productEntities";
import { mediaBestFormatUrl } from "@/lib/cms/strapiAdapter";

export type TrackableProduct = {
  productId: string;
  uuid?: string;
  slug?: string;
  sku?: string;
  name?: string;
  displayName?: string;
  brand?: string;
  category?: string;
  subCategory?: string;
  productType?: string | number;
  isNew?: boolean;
  image?: string;
  price?: number | { mrp?: number; sellingPrice?: number; [k: string]: unknown };
  lmsProductInfo?: LmsProductInfo;
  // product-details shape often has primaryImage / gallery
  primaryImage?: any;
  [key: string]: any;
};

export const AnalyticsEvent = {
  // Search
  SEARCH_SUBMITTED: "search_submitted",
  SEARCH_CLEARED: "search_cleared",
  SEARCH_RESULTS_VIEWED: "search_results_viewed",

  // Views
  STORE_VIEWED: "store_viewed",
  CATEGORY_VIEWED: "category_viewed",
  CATEGORY_FILTERS_CHANGED: "category_filters_changed",
  PRODUCT_VIEWED: "product_viewed",
  VOUCHER_VIEWED: "voucher_viewed",
  DEALS_VIEWED: "deals_viewed",
  DEAL_VIEWED: "deal_viewed",
  VOUCHERS_VIEWED: "vouchers_viewed",

  // Clicks
  PRODUCT_CLICKED: "product_clicked",
  VOUCHER_CLICKED: "voucher_clicked",
  DEAL_CLICKED: "deal_clicked",

  // Cart / Wishlist
  ADD_TO_CART: "add_to_cart",
  REMOVE_FROM_CART: "remove_from_cart",
  CART_QUANTITY_CHANGED: "cart_quantity_changed",
  PDP_QUANTITY_CHANGED: "pdp_quantity_changed",
  ADD_TO_WISHLIST: "add_to_wishlist",
  REMOVE_FROM_WISHLIST: "remove_from_wishlist",
  WISHLIST_CLEARED: "wishlist_cleared",

  // Payment / Checkout
  REDEEM_POINTS_STARTED: "redeem_points_started",
  REDEEM_POINTS_FAILED: "redeem_points_failed",
  ORDER_INITIATED: "order_initiated",
  ORDER_INITIATE_FAILED: "order_initiate_failed",
  PAYMENT_REDIRECTED_TO_GATEWAY: "payment_redirected_to_gateway",
  PAYMENT_MODAL_OPENED: "payment_modal_opened",
  PAYMENT_MODAL_DISMISSED: "payment_modal_dismissed",
  PAYMENT_CONFIRMATION_STARTED: "payment_confirmation_started",
  PAYMENT_CONFIRMATION_FAILED: "payment_confirmation_failed",
  PAYMENT_SUCCESS: "payment_success",
  PAYMENT_FAILURE: "payment_failure",
} as const;

const SENSITIVE_KEYS = new Set([
  "email",
  "phone",
  "mobile",
  "address",
  "addressidentifier",
  "emailidentifier",
  "mobileidentifier",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "authorization",
  "password",
  "otp",
  "code",
  "state",
]);

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeValue);

  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) continue;
      out[k] = sanitizeValue(v);
    }
    return out;
  }

  return value;
}

function track(name: string, payload?: ApiObject) {
  const sanitized = (sanitizeValue(payload || {}) || {}) as ApiObject;
  amsTrack(name, {
    ...sanitized,
    event_ts: Date.now(),
  });
}

function getDomain(url?: string) {
  if (!url) return undefined;
  try {
    return new URL(url).hostname;
  } catch {
    return undefined;
  }
}

function inferImage(product: TrackableProduct) {
  if (product.image) return product.image;
  return mediaBestFormatUrl(product?.primaryImage, "large");
}

function inferPrice(product: TrackableProduct) {
  if (typeof product.price === "number") return product.price;
  if (product.price && typeof product.price === "object") {
    const p = product.price as { mrp?: number; sellingPrice?: number };
    return p.sellingPrice ?? p.mrp;
  }
  return undefined;
}

export function toProductPayload(product: TrackableProduct) {
  return {
    product_id: product.productId,
    uuid: product.uuid,
    slug: product.slug,
    sku: product.sku,
    name: product.name,
    display_name: product.displayName,
    brand: product.brand,
    category: product.category,
    sub_category: product.subCategory,
    product_type: product.productType,
    is_new: product.isNew,
    in_stock: product.lmsProductInfo?.isInStock,
    discount: product.lmsProductInfo?.discount,
    mrp: product.lmsProductInfo?.mrp,
    actual_points:
      product.lmsProductInfo?.productCurrencies?.[CurrencyType.Points]?.productCurrencyValue,
    price: inferPrice(product),
    image: inferImage(product),
  };
}

// ---- Search ----
export function trackSearchSubmitted(params: {
  query: string;
  currencyType?: CurrencyType;
  page?: number;
  perPage?: number;
  source?: string;
}) {
  track(AnalyticsEvent.SEARCH_SUBMITTED, params as unknown as ApiObject);
}

export function trackSearchCleared(params: { previous_query?: string; source?: string }) {
  track(AnalyticsEvent.SEARCH_CLEARED, params as unknown as ApiObject);
}

export function trackSearchResultsViewed(params: {
  query: string;
  currencyType?: CurrencyType;
  page?: number;
  perPage?: number;
  results_count?: number;
  total_count?: number;
}) {
  track(AnalyticsEvent.SEARCH_RESULTS_VIEWED, params as unknown as ApiObject);
}

// ---- Views ----
export function trackStoreViewed(params?: { source?: string }) {
  track(AnalyticsEvent.STORE_VIEWED, params as unknown as ApiObject);
}

export function trackCategoryViewed(params: {
  category_slug: string;
  product_type?: string | number;
  filters?: Record<string, unknown>;
}) {
  track(AnalyticsEvent.CATEGORY_VIEWED, params as unknown as ApiObject);
}

export function trackCategoryFiltersChanged(params: {
  category_slug: string;
  filters: Record<string, unknown>;
}) {
  track(AnalyticsEvent.CATEGORY_FILTERS_CHANGED, params as unknown as ApiObject);
}

export function trackProductViewed(params: {
  currencyType?: CurrencyType;
  quantity?: number;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.PRODUCT_VIEWED, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    quantity: params.quantity,
    source: params.source,
  });
}

export function trackVoucherViewed(params: {
  currencyType?: CurrencyType;
  quantity?: number;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.VOUCHER_VIEWED, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    quantity: params.quantity,
    source: params.source,
  });
}

export function trackDealsViewed(params: {
  active_tab?: string;
  sort_order?: string;
  redeem_count?: number;
  earn_count?: number;
}) {
  track(AnalyticsEvent.DEALS_VIEWED, params as unknown as ApiObject);
}

export function trackDealViewed(params: {
  deal_id: string;
  deal_name?: string;
  has_disclaimer?: boolean;
  redirect_domain?: string;
}) {
  track(AnalyticsEvent.DEAL_VIEWED, params as unknown as ApiObject);
}

export function trackVouchersViewed(params?: { source?: string }) {
  track(AnalyticsEvent.VOUCHERS_VIEWED, params as unknown as ApiObject);
}

// ---- Clicks ----
export function trackProductClicked(params: {
  currencyType?: CurrencyType;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.PRODUCT_CLICKED, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    source: params.source,
  });
}

export function trackVoucherClicked(params: { source?: string; product: TrackableProduct }) {
  track(AnalyticsEvent.VOUCHER_CLICKED, {
    ...toProductPayload(params.product),
    source: params.source,
  });
}

export function trackDealClicked(params: {
  deal_id: string;
  deal_name?: string;
  tab?: string;
  source?: string;
}) {
  track(AnalyticsEvent.DEAL_CLICKED, params as unknown as ApiObject);
}

// ---- Cart / Wishlist ----
export function trackAddToCart(params: {
  currencyType?: CurrencyType;
  quantity: number;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.ADD_TO_CART, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    quantity: params.quantity,
    source: params.source,
  });
}

export function trackRemoveFromCart(params: {
  currencyType?: CurrencyType;
  quantity?: number;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.REMOVE_FROM_CART, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    quantity: params.quantity,
    source: params.source,
  });
}

export function trackCartQuantityChanged(params: {
  currencyType?: CurrencyType;
  old_quantity: number;
  new_quantity: number;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.CART_QUANTITY_CHANGED, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    old_quantity: params.old_quantity,
    new_quantity: params.new_quantity,
    direction: params.new_quantity > params.old_quantity ? "increase" : "decrease",
    source: params.source,
  });
}

export function trackPdpQuantityChanged(params: {
  currencyType?: CurrencyType;
  old_quantity: number;
  new_quantity: number;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.PDP_QUANTITY_CHANGED, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    old_quantity: params.old_quantity,
    new_quantity: params.new_quantity,
    direction: params.new_quantity > params.old_quantity ? "increase" : "decrease",
    source: params.source,
  });
}

export function trackAddToWishlist(params: {
  currencyType?: CurrencyType;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.ADD_TO_WISHLIST, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    source: params.source,
  });
}

export function trackRemoveFromWishlist(params: {
  currencyType?: CurrencyType;
  source?: string;
  product: TrackableProduct;
}) {
  track(AnalyticsEvent.REMOVE_FROM_WISHLIST, {
    ...toProductPayload(params.product),
    currency_type: params.currencyType,
    source: params.source,
  });
}

export function trackWishlistCleared(params: {
  currencyType?: CurrencyType;
  previous_count?: number;
}) {
  track(AnalyticsEvent.WISHLIST_CLEARED, params as unknown as ApiObject);
}

// ---- Payment / Checkout ----
export function trackRedeemPointsStarted(params: {
  currencyType?: CurrencyType;
  points_to_redeem: number;
}) {
  track(AnalyticsEvent.REDEEM_POINTS_STARTED, params as unknown as ApiObject);
}

export function trackRedeemPointsFailed(params: {
  currencyType?: CurrencyType;
  points_to_redeem: number;
  error_message?: string;
}) {
  track(AnalyticsEvent.REDEEM_POINTS_FAILED, params as unknown as ApiObject);
}

export function trackOrderInitiated(params: {
  currencyType?: CurrencyType;
  order_reference?: string;
  order_confirmed?: boolean;
  payment_required?: boolean;
  has_shipping_address?: boolean;
  has_voucher_email?: boolean;
  has_voucher_phone?: boolean;
}) {
  track(AnalyticsEvent.ORDER_INITIATED, params as unknown as ApiObject);
}

export function trackOrderInitiateFailed(params: {
  currencyType?: CurrencyType;
  error_message?: string;
}) {
  track(AnalyticsEvent.ORDER_INITIATE_FAILED, params as unknown as ApiObject);
}

export function trackPaymentRedirectedToGateway(params: {
  order_reference?: string;
  payment_gateway_domain?: string;
}) {
  track(AnalyticsEvent.PAYMENT_REDIRECTED_TO_GATEWAY, params as unknown as ApiObject);
}

export function trackPaymentModalOpened(params: {
  order_reference?: string;
  currencyType?: CurrencyType;
  payment_gateway?: string;
}) {
  track(AnalyticsEvent.PAYMENT_MODAL_OPENED, {
    ...params,
    payment_gateway: params.payment_gateway ?? "razorpay",
  } as unknown as ApiObject);
}

export function trackPaymentModalDismissed(params: {
  order_reference?: string;
  currencyType?: CurrencyType;
  dismiss_reason?: "user_cancelled" | "payment_failed" | "closed";
  payment_gateway?: string;
}) {
  track(AnalyticsEvent.PAYMENT_MODAL_DISMISSED, {
    ...params,
    payment_gateway: params.payment_gateway ?? "razorpay",
  } as unknown as ApiObject);
}

export function trackPaymentConfirmationStarted(params: { gateway_param_keys?: string[] }) {
  track(AnalyticsEvent.PAYMENT_CONFIRMATION_STARTED, params as unknown as ApiObject);
}

export function trackPaymentConfirmationFailed(params: { error_message?: string }) {
  track(AnalyticsEvent.PAYMENT_CONFIRMATION_FAILED, params as unknown as ApiObject);
}

export function trackPaymentSuccess(params: {
  currencyType?: CurrencyType;
  order_reference: string;
  total_points_used?: number;
  item_count?: number;
  product_ids?: string[];
}) {
  track(AnalyticsEvent.PAYMENT_SUCCESS, params as unknown as ApiObject);
}

export function trackPaymentFailure(params: {
  currencyType?: CurrencyType;
  order_reference?: string;
  error_message?: string;
  failure_reason?: string;
}) {
  track(AnalyticsEvent.PAYMENT_FAILURE, params as unknown as ApiObject);
}

export const analyticsUtils = { getDomain };
