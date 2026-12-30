import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { getProductDetails } from "@/app/api/cms/cmsService";
import { ProductType } from "@/common/cmsEntities/productEntities";

function isDraftRequest(request: NextRequest): boolean {
  return request.nextUrl.searchParams.get("status") === "draft";
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ productType: string; uuid: string }> }
) {
  try {
    const params = await context.params;
    const productType = params.productType.trim() as ProductType;
    const uuid = params.uuid.trim();
    const preview = isDraftRequest(request);
    const productDetails = await getProductDetails(productType, uuid, { preview });

    if (!productDetails) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(productDetails);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status ?? 502;
      const cmsError = error.response?.data;
      return NextResponse.json(
        {
          error: "CMS product details request failed",
          cmsStatus: status,
          cmsError,
        },
        { status: status >= 400 && status < 600 ? status : 502 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
