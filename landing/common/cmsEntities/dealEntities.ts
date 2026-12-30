export interface DealBrand {
  id: string;
  name: string;
  description?: string;
  logo: string;
  terms?: string | string[];
  termsAndConditions?: string | string[];
  termsAndConditionsHtml?: string;
  viewStoreUrl?: string;
  ctaLink?: string;
  url?: string;
  buttonLink?: string;
  buttonText?: string;
  image?: string;
  banner?: string;
  heroImage?: string;
  modalImage?: string;
  tab: "earn" | "redeem";
  disclaimer?: {
    title?: string;
    description?: string;
    content?: string;
  };
  redirectLink?: string;
  redirectUrl?: string;
}

export interface DealsApiResponse {
  data: DealBrand[];
}
