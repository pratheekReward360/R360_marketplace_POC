export enum QueryStaleTime {
  FIVE_MINUTES = 5 * 60 * 1000,
  SIXTY_MINUTES = 60 * 60 * 1000,
}

export enum CmsPaths {
  ELASTIC_SEARCH_PATH = "/cache/elastic/strapi-plugin-elasticsearch-product-index-axis/_search",

  REWARDS_HOME_PATH = "/cache/api/edge-rewards-home",
  PRODUCTS_PATH = "/cache/api/products",
  PRODUCT_CATEGORIES_PATH = "/cache/api/categories",
  LANDING_PAGE_PATH = "/cache/api/axis-landing-page",
  DEALS_OF_THE_WEEK_PATH = "/cache/api/deal-store-carousels",
  VOUCHER_PAGE_PATH = "/cache/api/axis-edge-voucher-page",
  FAQ_DOCS_PATH = "/cache/api/faq-docs",
  WEBSITE_CONFIGS_PATH = "/cache/api/website-configs",
  EXCLUSIVE_DEALS_PATH = "/cache/api/exclusive-deals",
}
