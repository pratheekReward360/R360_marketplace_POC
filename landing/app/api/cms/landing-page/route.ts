import { NextRequest, NextResponse } from "next/server";
import { getLandingPageData } from "@/app/api/cms/cmsService";
import { handleApiError } from "@/lib/apiErrorHandler";

export async function GET(request: NextRequest) {
  try {
    const data = await getLandingPageData();

    if (!data) {
      return NextResponse.json({ error: "Landing page data not found" }, { status: 404 });
    }

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/api/cms/landing-page",
      method: "GET",
    });
  }
}
