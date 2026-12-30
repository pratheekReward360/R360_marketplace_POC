import { NextRequest, NextResponse } from "next/server";
import { getProductCategories, getRewardHomeProductCategories } from "@/app/api/cms/cmsService";
import { ProductType } from "@/common/cmsEntities/productEntities";

export async function GET(_: NextRequest, context: { params: Promise<{ productType: string }> }) {
  const productType = (await context.params).productType.trim() as ProductType;

  if (productType === ProductType.digital_voucher) {
    const response = await getProductCategories(productType);
    return NextResponse.json(response);
  }

  const response = await getRewardHomeProductCategories();
  return NextResponse.json(response);
}
