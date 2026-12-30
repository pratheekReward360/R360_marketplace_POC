import { NextResponse } from "next/server";
import { getContactUsContent } from "@/app/api/cms/cmsService";
import { handleApiError } from "@/lib/apiErrorHandler";

export async function GET() {
  try {
    const data = await getContactUsContent();

    if (!data) {
      return NextResponse.json({ error: "Contact us content not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/api/cms/contact-us",
      method: "GET",
    });
  }
}
