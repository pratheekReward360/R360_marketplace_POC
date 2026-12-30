import commonEn from "./locales/en/common.json";
import commonHi from "./locales/hi/common.json";
import headerEn from "./locales/en/header.json";
import headerHi from "./locales/hi/header.json";
import footerEn from "./locales/en/footer.json";
import footerHi from "./locales/hi/footer.json";
import aboutUsEn from "./locales/en/about-us.json";
import aboutUsHi from "./locales/hi/about-us.json";
import privacyPolicyEn from "./locales/en/privacy-policy.json";
import privacyPolicyHi from "./locales/hi/privacy-policy.json";
import faqEn from "./locales/en/faq.json";
import faqHi from "./locales/hi/faq.json";
import voucherRedemptionEn from "./locales/en/voucher-redemption.json";
import voucherRedemptionHi from "./locales/hi/voucher-redemption.json";
import dealsEn from "./locales/en/deals.json";
import dealsHi from "./locales/hi/deals.json";
import landingPageEn from "./locales/en/landing-page.json";
import landingPageHi from "./locales/hi/landing-page.json";
import cartEn from "./locales/en/cart.json";
import cartHi from "./locales/hi/cart.json";
import contactUsEn from "./locales/en/contact-us.json";
import contactUsHi from "./locales/hi/contact-us.json";
import searchEn from "./locales/en/search.json";
import searchHi from "./locales/hi/search.json";
import storeEn from "./locales/en/store.json";
import storeHi from "./locales/hi/store.json";
import wishlistEn from "./locales/en/wishlist.json";
import wishlistHi from "./locales/hi/wishlist.json";
import paymentEn from "./locales/en/payment.json";
import paymentHi from "./locales/hi/payment.json";
import orderHistoryEn from "./locales/en/order-history.json";
import orderHistoryHi from "./locales/hi/order-history.json";
import pointsSummaryEn from "./locales/en/points-summary.json";
import pointsSummaryHi from "./locales/hi/points-summary.json";
import categoryEn from "./locales/en/category.json";
import categoryHi from "./locales/hi/category.json";
import loginEn from "./locales/en/login.json";
import loginHi from "./locales/hi/login.json";
import confirmOrderEn from "./locales/en/confirm-order.json";
import confirmOrderHi from "./locales/hi/confirm-order.json";
import productEn from "./locales/en/product.json";
import productHi from "./locales/hi/product.json";
import notFoundEn from "./locales/en/not-found.json";
import notFoundHi from "./locales/hi/not-found.json";
import errorEn from "./locales/en/error.json";
import errorHi from "./locales/hi/error.json";
import orderOverridesEn from "./locales/en/order-overrides.json";
import orderOverridesHi from "./locales/hi/order-overrides.json";

// Supported locales - add more as translations become available
export type Locale = "en" | "hi";

// Default locale fallback
export const DEFAULT_LOCALE: Locale = "en";

// List of supported locales
export const SUPPORTED_LOCALES: Locale[] = ["en", "hi"];

// Locale display names
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  hi: "हिंदी",
};

export interface ContentConfig {
  common: typeof commonEn;
  header: typeof headerEn;
  footer: typeof footerEn;
  "about-us": typeof aboutUsEn;
  "privacy-policy": typeof privacyPolicyEn;
  faq: typeof faqEn;
  "voucher-redemption": typeof voucherRedemptionEn;
  deals: typeof dealsEn;
  "landing-page": typeof landingPageEn;
  cart: typeof cartEn;
  "contact-us": typeof contactUsEn;
  search: typeof searchEn;
  store: typeof storeEn;
  wishlist: typeof wishlistEn;
  payment: typeof paymentEn;
  "order-history": typeof orderHistoryEn;
  "points-summary": typeof pointsSummaryEn;
  category: typeof categoryEn;
  login: typeof loginEn;
  "confirm-order": typeof confirmOrderEn;
  product: typeof productEn;
  "not-found": typeof notFoundEn;
  error: typeof errorEn;
  order_overrides: typeof orderOverridesEn;
}

// Helper function to get locale content with fallback
function getLocaleContent(locale: Locale): ContentConfig {
  if (locale === "hi") {
    return {
      common: commonHi,
      header: headerHi,
      footer: footerHi,
      "about-us": aboutUsHi,
      "privacy-policy": privacyPolicyHi,
      faq: faqHi,
      "voucher-redemption": voucherRedemptionHi,
      deals: dealsHi,
      "landing-page": landingPageHi,
      cart: cartHi,
      "contact-us": contactUsHi,
      search: searchHi,
      store: storeHi,
      wishlist: wishlistHi,
      payment: paymentHi,
      "order-history": orderHistoryHi,
      "points-summary": pointsSummaryHi,
      category: categoryHi,
      login: loginHi,
      "confirm-order": confirmOrderHi,
      product: productHi,
      "not-found": notFoundHi,
      error: errorHi,
      order_overrides: orderOverridesHi,
    };
  }

  return {
    common: commonEn,
    header: headerEn,
    footer: footerEn,
    "about-us": aboutUsEn,
    "privacy-policy": privacyPolicyEn,
    faq: faqEn,
    "voucher-redemption": voucherRedemptionEn,
    deals: dealsEn,
    "landing-page": landingPageEn,
    cart: cartEn,
    "contact-us": contactUsEn,
    search: searchEn,
    store: storeEn,
    wishlist: wishlistEn,
    payment: paymentEn,
    "order-history": orderHistoryEn,
    "points-summary": pointsSummaryEn,
    category: categoryEn,
    login: loginEn,
    "confirm-order": confirmOrderEn,
    product: productEn,
    "not-found": notFoundEn,
    error: errorEn,
    order_overrides: orderOverridesEn,
  };
}

const contentConfig: Record<Locale, ContentConfig> = {
  en: getLocaleContent("en"),
  hi: getLocaleContent("hi"),
};

export default contentConfig;
