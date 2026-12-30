import { NextResponse } from "next/server";
import { getTermsAndConditionsContent } from "@/app/api/cms/cmsService";
import { handleApiError } from "@/lib/apiErrorHandler";

export async function GET() {
  try {
    const data = await getTermsAndConditionsContent();

    if (!data) {
      return NextResponse.json(
        { error: "Terms and conditions content not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/api/cms/terms-and-conditions",
      method: "GET",
    });
  }
}
