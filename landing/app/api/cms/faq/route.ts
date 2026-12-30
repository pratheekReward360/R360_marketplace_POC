import { NextRequest, NextResponse } from "next/server";
import { getFaqDocs } from "@/app/api/cms/cmsService";
import { handleApiError } from "@/lib/apiErrorHandler";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug") ?? "faq-doc";
    const data = await getFaqDocs(slug);

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/api/cms/faq",
      method: "GET",
    });
  }
}
