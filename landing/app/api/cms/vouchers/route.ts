import { NextRequest, NextResponse } from "next/server";
import { getVoucherOffersFromEdgeRewardsHome } from "@/app/api/cms/cmsService";
import { serverConfig } from "@/lib/serverConfig";
import { mediaUrl, toCmsAbsoluteUrl } from "@/lib/cms/strapiAdapter";

export async function GET(_: NextRequest) {
  try {
    const categoryTile = await getVoucherOffersFromEdgeRewardsHome();

    if (!categoryTile || !categoryTile.CategoryRC) {
      return NextResponse.json({ offers: [] });
    }

    // Extract and format the voucher offers
    const offers = categoryTile.CategoryRC.map((category: any) => {
      const fullImageUrl = toCmsAbsoluteUrl(serverConfig().CMS_BASE_URL, mediaUrl(category.image));

      return {
        id: category.id,
        header: category.header,
        imageUrl: fullImageUrl,
        imageLink: category.imageLink || "",
      };
    });

    return NextResponse.json({ offers });
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
