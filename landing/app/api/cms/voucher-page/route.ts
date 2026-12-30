import { NextRequest, NextResponse } from "next/server";
import { getVoucherPageContent } from "@/app/api/cms/cmsService";

export async function GET(_: NextRequest) {
  try {
    const data = await getVoucherPageContent();
    if (!data) {
      return NextResponse.json(
        { error: "Voucher page content not available from CMS" },
        { status: 502 }
      );
    }
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
