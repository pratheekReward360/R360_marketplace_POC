import { NextResponse } from "next/server";
import { getHandpickedCarouselSimplified } from "@/app/api/cms/cmsService";

export async function GET() {
  try {
    const data = await getHandpickedCarouselSimplified();
    if (!data) {
      return NextResponse.json({ error: "Handpicked Carousel data not found" }, { status: 404 });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed to load handpicked carousel data" }, { status: 500 });
  }
}
