import { NextRequest, NextResponse } from "next/server";
import { getExclusiveDeals } from "@/app/api/cms/cmsService";

export async function GET(request: NextRequest) {
  try {
    const queryParams = request.nextUrl.searchParams;
    const populate = queryParams.get("populate") || "*";

    const data = await getExclusiveDeals(populate);

    if (!data) {
      return NextResponse.json({ error: "Exclusive deals data not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
