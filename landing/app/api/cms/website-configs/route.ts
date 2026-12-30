import { NextRequest, NextResponse } from "next/server";
import { getWebsiteConfigs } from "@/app/api/cms/website-configs/websiteConfigsService";
import { handleApiError } from "@/lib/apiErrorHandler";

export async function GET(_request: NextRequest) {
  try {
    const data = await getWebsiteConfigs();

    return NextResponse.json(
      { data },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/api/cms/website-configs",
      method: "GET",
    });
  }
}
