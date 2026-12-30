import { NextRequest, NextResponse } from "next/server";
import { getRewardsHomeData } from "@/app/api/cms/cmsService";
import { serverConfig } from "@/lib/serverConfig";
import { mediaUrl, toCmsAbsoluteUrl } from "@/lib/cms/strapiAdapter";

export async function GET(_: NextRequest) {
  try {
    const response = await getRewardsHomeData();

    if (response?.brandSection?.BrandMain) {
      const offers = response.brandSection.BrandMain.map((brand: any) => {
        const fullImageUrl = toCmsAbsoluteUrl(serverConfig().CMS_BASE_URL, mediaUrl(brand.image));

        return {
          id: brand.id,
          header: brand.header,
          imageUrl: fullImageUrl,
          imageLink: brand.imageLink || "",
        };
      });

      // Extract brandSection metadata for header, subheader, and button
      const brandSectionMeta = {
        tileHeader: response.brandSection.tileHeader || null,
        tileSubHeader: response.brandSection.tileSubHeader || null,
        buttonName: response.brandSection.buttonName || null,
        buttonLink: response.brandSection.buttonLink || null,
      };

      return NextResponse.json({ ...response, offers, brandSectionMeta });
    }

    return NextResponse.json({ ...response, offers: [], brandSectionMeta: null });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
