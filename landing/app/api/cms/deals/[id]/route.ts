import { NextRequest, NextResponse } from "next/server";
import { getDealDetails } from "@/app/api/cms/cmsService";

export async function GET(_: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const dealId = params.id.trim();

    if (!dealId) {
      return NextResponse.json({ error: "Deal ID is required" }, { status: 400 });
    }

    const dealDetails = await getDealDetails(dealId);

    if (!dealDetails) {
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    return NextResponse.json(dealDetails);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
