export interface HeaderComponent {
  id: number;
  __component: string;
  isActive?: boolean;
  title: string;
  subTitle: string;
  imagePath: string | null;
  imageLabel: string | null;
  imageHowerLink: string | null;
  logo: {
    data: {
      id: number;
      attributes: {
        name: string;
        alternativeText: string | null;
        caption: string | null;
        width: number;
        height: number;
        formats: any;
        hash: string;
        ext: string;
        mime: string;
        size: number;
        url: string;
        previewUrl: string | null;
        provider: string;
        provider_metadata: {
          public_id: string;
          resource_type: string;
        };
        createdAt: string;
        updatedAt: string;
      };
    };
  };
  bgImage: {
    data: {
      id: number;
      attributes: {
        name: string;
        alternativeText: string | null;
        caption: string | null;
        width: number;
        height: number;
        formats: any;
        hash: string;
        ext: string;
        mime: string;
        size: number;
        url: string;
        previewUrl: string | null;
        provider: string;
        provider_metadata: {
          public_id: string;
          resource_type: string;
        };
        createdAt: string;
        updatedAt: string;
      };
    };
  };
  subLogo: {
    data: null;
  };
}

export interface CategoryRC {
  id: number;
  header: string;
  imageLink: string;
  image: {
    data: {
      id: number;
      attributes: {
        name: string;
        alternativeText: string | null;
        caption: string | null;
        width: number;
        height: number;
        formats: any;
        hash: string;
        ext: string;
        mime: string;
        size: number;
        url: string;
        previewUrl: string | null;
        provider: string;
        provider_metadata: {
          public_id: string;
          resource_type: string;
        };
        createdAt: string;
        updatedAt: string;
      };
    };
  };
}

export interface CategoryTileComponent {
  id: number;
  __component: string;
  isActive?: boolean;
  header: string;
  subHeader: string;
  shape: string | null;
  bgColour: string | null;
  image: {
    data: {
      id: number;
      attributes: {
        name: string;
        alternativeText: string | null;
        caption: string | null;
        width: number;
        height: number;
        formats: any;
        hash: string;
        ext: string;
        mime: string;
        size: number;
        url: string;
        previewUrl: string | null;
        provider: string;
        provider_metadata: {
          public_id: string;
          resource_type: string;
        };
        createdAt: string;
        updatedAt: string;
      };
    };
  };
  CategoryRC: CategoryRC[];
}

export interface BrandSectionComponent {
  id: number;
  __component: string;
  isActive?: boolean;
  type: string;
  tileHeader: string | null;
  tileSubHeader: string | null;
  buttonName: string | null;
  buttonLink: string | null;
  bgColour: string | null;
  BrandMain: Array<{
    id: number;
    header: string;
    subHeader: string | null;
    imageLink: string | null;
    image: {
      data: {
        id: number;
        attributes: {
          name: string;
          alternativeText: string | null;
          caption: string | null;
          width: number;
          height: number;
          formats: any;
          hash: string;
          ext: string;
          mime: string;
          size: number;
          url: string;
          previewUrl: string | null;
          provider: string;
          provider_metadata: {
            public_id: string;
            resource_type: string;
          };
          createdAt: string;
          updatedAt: string;
        };
      };
    };
  }>;
}

export interface SubBannerComponent {
  id: number;
  __component: string;
  isActive?: boolean;
  bgColour: string | null;
  SubBannerRepeatable: Array<{
    id: number;
    buttonName: string | null;
    buttonLink: string | null;
    badgeName: string | null;
    image: {
      data: {
        id: number;
        attributes: {
          name: string;
          alternativeText: string | null;
          caption: string | null;
          width: number;
          height: number;
          formats: any;
          hash: string;
          ext: string;
          mime: string;
          size: number;
          url: string;
          previewUrl: string | null;
          provider: string;
          provider_metadata: {
            public_id: string;
            resource_type: string;
          };
          createdAt: string;
          updatedAt: string;
        };
      };
    };
  }>;
}

export interface CarouselComponent {
  id: number;
  __component: string;
  isActive?: boolean;
  header: string;
  subHeader: string | null;
  buttonName: string | null;
  buttonLink: string | null;
  dealText: string | null;
  type: string;
  bgColour: string | null;
  tileTextColour: string | null;
  tileBgColour: string | null;
  productBgColour: string | null;
  bgHeader: string | null;
  dealTime: string | null;
  bgImage: {
    data: null;
  };
  image: {
    data: null;
  };
  products: {
    data: {
      id: number;
      attributes: {
        name: string;
        slug: string;
        sku: string;
        createdAt: string;
        updatedAt: string;
        publishedAt: string;
        searchTerms: string;
        shortDescription: string;
        longDescription: string;
        stockCount: number;
        isActive: boolean;
        productType: string;
        terms: string;
        howToUse: string;
        displayName: string;
        collectionKey: string;
        imagePath: string;
        productId: string;
        code: string | null;
        type: string | null;
        option: string | null;
        configurable: string | null;
        color: string | null;
        size: string | null;
        colorHexcode: string | null;
        warranty: string | null;
        returnPolicy: string | null;
        rating: number | null;
        review: string | null;
        supplier: string | null;
        leadTime: string | null;
        packageContents: string | null;
        productDetails: string | null;
        instaVoucher: string | null;
        sequence: number | null;
        defaultSKU: string | null;
        parentCode: string | null;
        speicifications: string | null;
        programType: string | null;
        primaryImage: {
          data: {
            id: number;
            attributes: {
              name: string;
              alternativeText: string | null;
              caption: string | null;
              width: number | null;
              height: number | null;
              formats: {
                large?: {
                  url: string;
                  provider_metadata: { public_id: string; resource_type: string };
                };
                small?: {
                  url: string;
                  provider_metadata: { public_id: string; resource_type: string };
                };
                medium?: {
                  url: string;
                  provider_metadata: { public_id: string; resource_type: string };
                };
                xlarge?: {
                  url: string;
                  provider_metadata: { public_id: string; resource_type: string };
                };
                xxlarge?: {
                  url: string;
                  provider_metadata: { public_id: string; resource_type: string };
                };
                original: { url: string };
              };
              hash: string | null;
              ext: string | null;
              mime: string;
              size: number;
              url: string;
              previewUrl: string | null;
              provider: string;
              provider_metadata: {
                public_id: string;
              };
              createdAt: string;
              updatedAt: string;
            };
          } | null;
        };
        price: {
          id: number;
          mrp: number;
          sellingPrice: number;
          points: number | null;
          currency: string;
          symbol: string;
          discountPercent: number | null;
          discountValue: number | null;
        };
      };
    }[];
  };
}

interface FooterComponent {
  id: number;
  __component: string;
  isActive?: boolean;
  data: {
    links: {
      url: string;
      title: string;
    }[];
    poweredBy: {
      logo: string;
      text: string;
    };
    copyrightText: string;
    copyrightTextLink: {
      url: string;
      title: string;
    }[];
  };
}

export interface RewardsHomeData {
  header?: HeaderComponent;
  categoryTile?: CategoryTileComponent;
  dealsOfTheWeek?: CarouselComponent;
  brandSection?: BrandSectionComponent;
  footer?: FooterComponent;
  carouselComponent?: CarouselComponent;
  subBanner?: SubBannerComponent;
}
