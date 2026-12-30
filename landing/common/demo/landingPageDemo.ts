import type {
  ProcessedLandingPageData,
  SimplifiedCuratedProduct,
} from "@/common/cmsEntities/landingPageEntities";
import type { LmsProductInfo } from "@/common/cmsEntities/productEntities";
import type { ExclusiveDealsData } from "@/app/api/cms/cmsService";
import { CurrencyType } from "@/apis/lms/entities";

/**
 * Demo content for the landing page, taken from the public EDGE REWARDS site on 30 December 2026.
 * Images load from the bank's own public image host. Used only when no back end is set
 * (see lib/demoMode.ts).
 */
const CDN = "https://daychff8vq530.cloudfront.net";
const BANNERS = `${CDN}/MarketPlace/en-IN/axis/BannerImage`;

function item(
  id: number,
  productId: string,
  slug: string,
  name: string,
  image: string,
  points?: number,
  redeemType?: "online" | "offline" | "both"
): SimplifiedCuratedProduct {
  return {
    id,
    productId,
    slug,
    name,
    category: redeemType ? "vouchers" : "trending-products",
    imageUrl: `${CDN}/${image}`,
    redeemType,
    // The cards read only the points price, so the rest of the LMS record is left out.
    lmsProductInfo: points
      ? ({
          productId,
          isInStock: true,
          productCurrencies: { [CurrencyType.Points]: { productCurrencyValue: points } },
        } as unknown as LmsProductInfo)
      : undefined,
  };
}

const products = [
  item(
    1,
    "3a40ad04-309e-42dd-b51e-22c2991d7e4e",
    "butterfly-trio-3-burner-glass-gas-stove",
    "Butterfly Trio 3-Burner Glass Gas Stove",
    "AXRE420.webp",
    48995
  ),
  item(
    2,
    "b229b403-d01f-4566-9d3d-bced46cc6f76",
    "ambrane-aerobliss-car-air-purifier",
    "Ambrane AeroBliss Car Air Purifier",
    "AXRE421.webp",
    30345
  ),
  item(
    3,
    "e57f70a1-16d0-4315-b69e-6800b3c044e9",
    "celtic-vintage-leather-office-briefcase",
    "Celtic Vintage Leather Office Briefcase",
    "AXRE399.webp",
    29495
  ),
  item(
    4,
    "be155c05-14bc-4bfb-a82e-cf6936549caa",
    "pepe-jeans-baker-street-duffle-bag",
    "Pepe Jeans Baker Street Duffle Bag",
    "AXRE408.webp",
    25495
  ),
  item(
    5,
    "33bdc267-3381-4970-a777-187e15ea1544",
    "rosha-zenith-lite-cordless-lamp",
    "Rosha Zenith Lite Cordless Lamp- Buy One Get One",
    "AXRE410.jpg",
    25495
  ),
  item(
    6,
    "f519a174-a20c-47c1-a664-38522d901868",
    "boult-x70-true-wireless-earbuds",
    "Boult X70 True Wireless Earbuds - Buy One Get One",
    "AXRE417.webp",
    undefined
  ),
  item(
    7,
    "9d53499d-62ea-48f3-b8ed-7d3ce53af595",
    "fastrack-rave-fx2-smartwatch",
    "Fastrack Rave FX2 Smartwatch",
    "AXRE418.webp",
    20325
  ),
];

const vouchers = [
  item(
    101,
    "2b0bbc2b-7360-4666-988c-a77578b0fad1",
    "firstcry-gift-card-rs-10000",
    "FirstCry",
    "Firstcry.png",
    50000,
    "online"
  ),
  item(
    102,
    "1882b09b-f809-4a5c-a960-b62431300bb0",
    "pc-jewellers-diamond-jewellery-gift-card-rs-10000",
    "PC Jewellers Diamond Jewellery",
    "PC_Jeweller.png",
    50000,
    "both"
  ),
  item(
    103,
    "5090373c-9346-410f-857b-3845490426e8",
    "ferns-n-petals-gift-card-rs-5000",
    "Ferns N Petals",
    "FNP.png",
    25000,
    "online"
  ),
  item(
    104,
    "e346394e-9c95-4ce2-b744-736bb1132d60",
    "mia-by-tanishq-gift-card-rs-5000",
    "Mia by Tanishq",
    "Mia_by_Tanishq.png",
    25000,
    "offline"
  ),
  item(
    105,
    "a48e00bf-0436-493a-85ee-e7cfa9891c15",
    "malabar-diamond-jewellery-gift-card-rs-3000",
    "Malabar Diamond Jewellery",
    "Malabar_Online_and_InStore.png",
    15000,
    "both"
  ),
  item(
    106,
    "ca49f50e-1e2b-49ae-9d53-4c7692d4437e",
    "cinepolis-gift-card-rs-2000",
    "Cinepolis",
    "Cinepolis.png",
    10000,
    "online"
  ),
  item(
    107,
    "9a0a2704-39fb-4b16-9f54-0b60fa4320cb",
    "muscle-blaze-gift-card-rs-2000",
    "Muscle Blaze",
    "Muscleblaze.png",
    10000,
    "online"
  ),
];

const inStorePartners = [
  "Joyalukkas",
  "Kalyan_Jewellers",
  "Marks_and_Spencer",
  "Mokobara",
  "myG",
  "Pai_International",
  "Puma",
  "Spykar",
  "Natures_Basket",
  "Himalaya",
  "Croma",
  "Absolute_Barbecues",
  "Barista",
  "Celio",
  "Dominos",
];

export const demoLandingPageData: ProcessedLandingPageData = {
  bannerComponents: [
    {
      id: 1,
      __component: "banner-components.banner",
      name: "points banner",
      type: "banner",
      buttonText: "",
      header: "Unlock Your Exclusive Rewards",
      subHeader:
        "Use Axis Bank EDGE Reward Points or Miles for shopping, vouchers, travel or partner deals",
      imageUrl: `${CDN}/Axis_resources/Banner/banner.webp`,
      mobileImageUrl: `${CDN}/Axis_resources/Banner/banner_mobile.webp`,
      banners: [],
    },
    {
      id: 2,
      __component: "banner-components.banner",
      name: "carousel",
      sideText: "carousel banner",
      type: "carousel",
      buttonText: "",
      banners: [
        "Desktop%20Version%20Banner%20Size_1800x540.jpeg",
        "LandingPageRefer_desktop_banner.png",
        "Desktop%20Version%20Banner%20Size_1800x540.png",
      ].map((file, index) => ({
        id: index + 1,
        name: `Offer ${index + 1}`,
        buttonText: "",
        buttonLink: "/store",
        imageUrl: `${BANNERS}/${file}`,
        isActive: true,
      })),
    },
  ],
  categoryTile: {
    header: "Discover New Deals Every Month",
    categories: [
      { id: 1, label: "Store", link: "/store", imageUrl: `${CDN}/Axis_resources/Images/Store.svg` },
      {
        id: 2,
        label: "Vouchers",
        link: "/vouchers",
        imageUrl: `${CDN}/Axis_resources/Images/Voucher.svg`,
      },
      { id: 3, label: "Deals", link: "/deals", imageUrl: `${CDN}/Axis_resources/Images/Deals.svg` },
      {
        id: 4,
        label: "Travel EDGE",
        // Only marks the tile as Travel EDGE; the address comes from NEXT_PUBLIC_TRAVEL_EDGE_URL.
        link: "https://travel-edge",
        imageUrl: `${CDN}/Axis_resources/Images/Travel.svg`,
      },
    ],
  },
  curatedCarousels: [
    {
      id: 1,
      header: "Trending Products",
      buttonName: "Explore",
      buttonLink: "/store/trending-products",
      products,
    },
    {
      id: 2,
      header: "Curated for you",
      buttonName: "Explore",
      buttonLink: "/vouchers",
      products: vouchers,
    },
    {
      id: 3,
      header: "In-Store Redemption Partner",
      subHeader: "Redeem your points at top brand stores.",
      buttonName: "Explore",
      buttonLink: "/deals",
      products: [],
    },
  ],
  footerSupport: {
    quickLinks: [],
    copyrightText: "Copyright © 2026 Axis Bank, India",
    links: [
      { title: "Deals Store", url: "/deals" },
      { title: "Travel EDGE", url: "https://travel-edge" },
      { title: "About Us", url: "/about-us" },
      { title: "FAQs", url: "/faq" },
      { title: "Contact Us", url: "/contact-us" },
    ],
    copyrightTextLink: [
      { title: "Privacy Policy", url: "/privacy-policy" },
      { title: "Terms and Conditions", url: "/terms-and-conditions" },
    ],
  },
};

export const demoExclusiveDeals: ExclusiveDealsData = {
  redeem: inStorePartners.map((file, index) => ({
    id: index + 1,
    name: file.replaceAll("_", " "),
    image: `${CDN}/MarketPlace/en-IN/axis/In-Store%20Redemption/${file}_512x512.png`,
  })),
  earn: [],
};
