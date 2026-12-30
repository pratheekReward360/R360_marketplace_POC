import { CurrencyType } from "@/apis/lms/entities";

export enum SortBy {
  priceLowToHigh = "priceLowToHigh",
  priceHighToLow = "priceHighToLow",
  relevance = "relevance",
  newestFirst = "newestFirst",
}

export enum ProductType {
  physical = "physical",
  digital_voucher = "digital_voucher",
}

export interface ProductListingFilters {
  page?: number;
  perPage?: number;
  query?: string;
  productType?: ProductType;
  productIds?: string[];
  /** When true (e.g. order history by IDs), include CMS products with isActive: false */
  includeInactive?: boolean;
  isNew?: boolean;
  categorySlug?: string;
  subCategorySlugs?: string[];
  brandSlugs?: string[];
  minPrice?: number;
  maxPrice?: number;
  sortBy?: SortBy;
}

export interface AvailableProductFilters {
  subCategories: Array<{
    slug: string;
    name: string;
    count: number;
  }>;
  brands: Array<{
    slug: string;
    name: string;
    count: number;
  }>;
  priceRange: {
    min: number;
    max: number;
  };
}

export interface ProductCategory {
  slug: string;
  name: string;
  imageUrl: string;
}

export interface LmsProductPriceInfo {
  productId: string;
  currencyType: CurrencyType;
  productCurrencyValue: number;
  minCurrencyValue: number;
}

export interface LmsProductInfo {
  productId: string;
  vendorId: string;
  mrp: number;
  discount?: number;
  isInStock: boolean;
  isUnavailable?: boolean;
  productCurrencies: Record<CurrencyType, LmsProductPriceInfo>;
}

export interface VariantSizeOption {
  slug: string;
  price: string;
  default?: boolean;
  productId: string;
}

export interface Product {
  uuid: string;
  productId: string;
  sku: string;
  name: string;
  slug: string;
  productType: ProductType;
  image: string;
  brand: string;
  seller: string;
  category: string;
  price: number;
  isNew?: boolean;
  /** CMS active flag; false when product is unpublished / deactivated in catalog */
  isActive?: boolean;
  lmsProductInfo: LmsProductInfo;
  variant_size?: VariantSizeOption[];
  redeemType?: string;
  sequence?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSpecification {
  name: string;
  value: string;
}

export interface ProductDetails {
  howToUse: string;
  terms: string;
  helpline: string;
  validityMonths: string;
  redeemType: string;
  clubBrandOffers: boolean;
  reusable: boolean;
  rating: string;
  review: string;
  uuid: string;
  productId: string;
  code: string;
  name: string;
  slug: string;
  sku: string;
  displayName: string;
  shortDescription?: string;
  longDescription?: string;
  isActive: boolean;
  productType: ProductType;
  specifications_json?: ProductSpecification[];
  lmsProductInfo: LmsProductInfo;
  price: {
    id: number;
    mrp: number;
    sellingPrice: number;
    currency: string;
    symbol: string;
  };
  seller: any;
  primaryImage: {
    url?: string;
    name?: string;
    formats?: {
      large?: { url: string };
      small?: { url: string };
      medium?: { url: string };
      xlarge?: { url: string };
      original?: { url: string };
    };
  };
  categories: Array<{
    id: number;
    name: string;
    slug: string;
    description?: string;
  }>;
  subCategories: Array<{
    id: number;
    name: string;
    slug: string;
    description?: string;
  }>;
  brands: Array<{
    id: number;
    name: string;
    slug: string;
    description?: string;
  }>;
  media: null | Array<{
    url?: string;
    formats?: {
      large?: { url: string };
      small?: { url: string };
      medium?: { url: string };
    };
  }>;
}
