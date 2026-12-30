import { NextRequest, NextResponse } from "next/server";
import { getDealStoreCarousels } from "@/app/api/cms/cmsService";

export async function GET(request: NextRequest) {
  try {
    const queryParams = request.nextUrl.searchParams;
    const channelCode = queryParams.get("channelCode") || "AXISEDGE";

    const data = await getDealStoreCarousels(channelCode);

    if (!data) {
      return NextResponse.json({ error: "Deal store carousels data not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
