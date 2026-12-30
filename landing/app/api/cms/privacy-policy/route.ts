import { NextResponse } from "next/server";
import { getPrivacyPolicyContent } from "@/app/api/cms/cmsService";
import { handleApiError } from "@/lib/apiErrorHandler";

export async function GET() {
  try {
    const data = await getPrivacyPolicyContent();

    if (!data) {
      return NextResponse.json({ error: "Privacy policy content not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/api/cms/privacy-policy",
      method: "GET",
    });
  }
}
