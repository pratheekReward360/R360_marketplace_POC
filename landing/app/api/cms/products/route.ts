import { NextRequest, NextResponse } from "next/server";
import { ProductListingFilters, ProductType, SortBy } from "@/common/cmsEntities/productEntities";
import { getProducts } from "@/app/api/cms/cmsService";

const defaultPageSize = 10;

export async function GET(request: NextRequest) {
  const queryParams = request.nextUrl.searchParams;

  const pageParam = queryParams.get("page");
  const perPageParam = queryParams.get("perPage");
  const page = pageParam ? parseInt(pageParam, 10) : undefined;
  const perPage = perPageParam ? parseInt(perPageParam, 10) : undefined;
  const query = queryParams.get("query")?.trim();
  const productType = queryParams.get("productType")?.trim();
  const categorySlug = queryParams.get("categorySlug")?.trim();
  const subCategorySlugs = queryParams.getAll("subCategorySlugs[]");
  const brandSlugs = queryParams.getAll("brandSlugs[]");
  const minPrice = queryParams.get("minPrice");
  const maxPrice = queryParams.get("maxPrice");
  const isNew = queryParams.get("isNew") === "true";
  const productIds = queryParams.getAll("productIds[]");
  const sortBy = queryParams.get("sortBy")?.trim();

  const resolvedPerPage =
    perPage !== undefined && !isNaN(perPage)
      ? Math.min(Math.max(perPage, 1), 500)
      : defaultPageSize;
  const resolvedPage = page !== undefined && !isNaN(page) && page > 0 ? page : 1;

  const hasListingScope = Boolean(
    query ||
      categorySlug ||
      productIds.length > 0 ||
      subCategorySlugs.length > 0 ||
      brandSlugs.length > 0 ||
      isNew ||
      productType ||
      minPrice ||
      maxPrice
  );

  if (!hasListingScope) {
    return NextResponse.json(
      { data: [], meta: { totalCount: 0 } },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const filters: ProductListingFilters = {
    page: resolvedPage,
    perPage: resolvedPerPage,
    query,
    isNew,
    productType: productType as any as ProductType,
    productIds,
    categorySlug,
    subCategorySlugs,
    brandSlugs,
    minPrice: minPrice ? parseInt(minPrice, 10) : undefined,
    maxPrice: maxPrice ? parseInt(maxPrice, 10) : undefined,
    sortBy: sortBy as any as SortBy,
  };

  const startedAt = Date.now();
  const response = await getProducts(filters);

  console.warn("[api/cms/products] listing response", {
    durationMs: Date.now() - startedAt,
    path: request.nextUrl.pathname,
    search: request.nextUrl.search,
    filters: {
      page: resolvedPage,
      perPage: resolvedPerPage,
      productType,
      categorySlug,
      query,
      productIdsCount: productIds.length,
      sortBy,
    },
    returned: response?.data?.length ?? 0,
    totalCount: response?.meta?.totalCount ?? 0,
    sampleProductIds: (response?.data || []).slice(0, 5).map((p) => p.productId),
  });

  return NextResponse.json(response, {
    headers: {
      "Cache-Control": query
        ? "private, max-age=60, stale-while-revalidate=120"
        : "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
