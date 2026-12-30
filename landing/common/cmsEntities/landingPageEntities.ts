// Landing Page CMS Entities
import type { LmsProductInfo } from "./productEntities";

export interface ImageData {
  id: number;
  name: string;
  alternativeText?: string;
  caption?: string;
  width: number;
  height: number;
  formats?: {
    large?: ImageFormat;
    medium?: ImageFormat;
    small?: ImageFormat;
    thumbnail?: ImageFormat;
  };
  hash: string;
  ext: string;
  mime: string;
  size: number;
  url: string;
  previewUrl?: string;
  provider: string;
  provider_metadata: {
    public_id: string;
    resource_type: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ImageFormat {
  ext: string;
  url: string;
  hash: string;
  mime: string;
  name: string;
  path?: string;
  size: number;
  width: number;
  height: number;
  sizeInBytes: number;
  provider_metadata: {
    public_id: string;
    resource_type: string;
  };
}

export interface Icon {
  id: number;
  IconName: string;
  IconLink: string;
  IconImage?: ImageData | null;
}

export interface HeaderComponent {
  id: number;
  __component: "header-components.header";
  title: string;
  subTitle: string;
  imagePath?: string;
  imageLabel?: string;
  imageHowerLink?: string;
  Icon?: Icon[];
  imageMedia: ImageData;
  bgImage?: ImageData | null;
  subLogo?: ImageData;
  logo: ImageData;
}

export interface BannerComponent {
  id: number;
  __component: "banner-components.banner";
  isActive?: boolean;
  sideText?: string | null;
  header?: string | null;
  subHeader?: string | null;
  name: string;
  buttonText: string;
  buttonLink?: string | null;
  type: string;
  bgColour?: string | null;
  image?: ImageData | null;
  gallery?: ImageData[] | null;
  banners: Array<{
    id: number;
    name: string;
    description: string;
    isActive: boolean;
    startDate?: string;
    endDate?: string;
    createdAt: string;
    updatedAt: string;
    publishedAt: string;
    header?: string | null;
    sideText?: string | null;
    bgColour?: string | null;
    subHeader?: string | null;
    buttonLink?: string | null;
    buttonText: string;
    firstTabText?: string;
    secondTabText?: string;
    image1: ImageData[];
    image2?: ImageData[];
  }>;
}

export interface LandingCategoryItem {
  id: number;
  header?: string | null;
  imageLink?: string | null;
  image?: ImageData | null;
}

export interface LandingCategoryTileComponent {
  id: number;
  __component: "category-component.category-tile";
  isActive?: boolean;
  header?: string | null;
  subHeader?: string | null;
  shape?: string | null;
  bgColour?: string | null;
  image?: ImageData | null;
  CategoryRC?: LandingCategoryItem[];
}

export interface SimplifiedBannerCarousel {
  id: number;
  __component: "banner-components.banner";
  isActive?: boolean;
  name: string;
  type: string;
  buttonText: string;
  bgColor?: string | null;
  sideText?: string;
  header?: string;
  subHeader?: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  galleryImages?: string[];
  banners: SimplifiedBanner[];
}

export interface RushHourTileComponent {
  id: number;
  __component: "carousel-component.rush-hour-tile";
  isActive?: boolean;
  header?: string | null;
  subHeader?: string | null;
  buttonName?: string | null;
  buttonLink?: string | null;
  type?: string | null;
  bgColour?: string | null;
  tileTextColour?: string | null;
  tileBgColour?: string | null;
  productBgColour?: string | null;
  bgHeader?: string | null;
  dealText?: string | null;
  dealTime?: string | null;
  bgImage?: ImageData | null;
  products: Array<{
    id: number;
    categories: any;
    category: string;
    name?: string | null;
    slug?: string | null;
    sku?: string | null;
    productId?: string | null;
    productType?: string | null;
    displayName?: string | null;
    price?: {
      mrp?: number | null;
      sellingPrice?: number | null;
      points?: number | null;
      currency?: string | null;
      symbol?: string | null;
    } | null;
    brands?: Array<{
      id: number;
      name?: string | null;
      slug?: string | null;
    }>;
    primaryImage?: ImageData | null;
    terms?: string | null;
  }>;
}

// Simplified interfaces for easier use in components
export interface SimplifiedIcon {
  name: string;
  link: string;
  imageUrl: string;
}

export interface SimplifiedHeader {
  title: string;
  subTitle: string;
  logoUrl: string;
  imageMediaUrl: string;
  imagePath?: string;
  imageHowerLink?: string;
  subLogoUrl?: string;
  bgImageUrl?: string;
  icons: SimplifiedIcon[];
}

export interface SimplifiedBanner {
  id: number;
  name: string;
  header?: string | null;
  subHeader?: string | null;
  sideText?: string | null;
  buttonText: string;
  buttonLink?: string | null;
  imageUrl: string;
  mobileImageUrl?: string;
  isActive: boolean;
}

export interface SimplifiedBannerCarousel {
  isActive?: boolean;
  name: string;
  type: string;
  buttonText: string;
  sideText?: string;
  header?: string;
  subHeader?: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  galleryImages?: string[];
  banners: SimplifiedBanner[];
}

export interface SimplifiedCuratedProduct {
  category: string;
  id: number;
  name: string;
  slug?: string | null;
  sku?: string | null;
  productId?: string | null;
  lmsProductId?: string | null;
  brand?: string;
  imageUrl?: string;
  price?: number;
  currencySymbol?: string | null;
  productType?: string | null;
  termsHtml?: string | null;
  redeemType?: string | null;
  lmsProductInfo?: LmsProductInfo;
}

export interface SimplifiedCuratedCarousel {
  id: number;
  isActive?: boolean;
  header?: string | null;
  subHeader?: string | null;
  buttonName?: string | null;
  buttonLink?: string | null;
  sideText?: string | null;
  bgImageUrl?: string;
  bgColour?: string | null;
  dealText?: string | null;
  products: SimplifiedCuratedProduct[];
}

export interface SimplifiedCategory {
  id: number;
  label: string;
  link?: string;
  imageUrl: string;
}

export interface SimplifiedCategoryTile {
  isActive?: boolean;
  header?: string | null;
  subHeader?: string | null;
  categories: SimplifiedCategory[];
}

// Footer Quick Link entity from CMS
export interface FooterQuickLink {
  id: number;
  name: string;
  hyperLink: string | null;
}

// Footer Support Component from CMS
export interface FooterSupportComponent {
  id: number;
  __component: "footer-components.footer-support";
  FooterQuickLinks: FooterQuickLink[];
}

export interface FooterMetaLogo {
  logo?: string | null;
  redirectionUrl?: string | null;
}

export interface FooterMetaData {
  links?: Array<{ url?: string | null; title?: string | null }>;
  copyrightTextLink?: Array<{ url?: string | null; title?: string | null }>;
  BankLogo?: FooterMetaLogo | null;
  OpenEdgeRewardLogo?: FooterMetaLogo | null;
}

export interface FooterMetaComponent {
  id: number;
  __component: "footer-components.meta";
  data?: FooterMetaData;
}

// Simplified Footer Support for easier use in components
export interface SimplifiedFooterSupport {
  quickLinks: FooterQuickLink[];
  copyrightText?: string;
  links?: Array<{ url?: string | null; title?: string | null }>;
  copyrightTextLink?: Array<{ url?: string | null; title?: string | null }>;
  bankLogo?: FooterMetaLogo;
  openEdgeRewardLogo?: FooterMetaLogo;
}

export interface ProcessedLandingPageData {
  header?: SimplifiedHeader;
  bannerComponents?: SimplifiedBannerCarousel[];
  curatedCarousels?: SimplifiedCuratedCarousel[];
  notification?: SimplifiedCuratedCarousel;
  categoryTile?: SimplifiedCategoryTile;
  footerSupport?: SimplifiedFooterSupport;
}
