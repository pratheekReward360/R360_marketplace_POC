import { NextRequest, NextResponse } from "next/server";
import { getProductFilters } from "@/app/api/cms/cmsService";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ categorySlug: string }> }
) {
  const categorySlug = (await context.params).categorySlug.trim();

  const productFilters = await getProductFilters(categorySlug);

  if (!productFilters) {
    return NextResponse.json(
      { error: "Filters not found for the given category" },
      { status: 404 }
    );
  }

  return NextResponse.json(productFilters);
}
