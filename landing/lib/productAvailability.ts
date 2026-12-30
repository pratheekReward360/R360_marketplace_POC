interface ProductAvailabilitySource {
  isActive?: boolean;
  lmsProductInfo?: {
    isUnavailable?: boolean;
    isInStock?: boolean;
  };
}

export function isCatalogProductUnavailable(product?: ProductAvailabilitySource | null): boolean {
  return product?.isActive === false || !!product?.lmsProductInfo?.isUnavailable;
}

export function isCatalogProductOutOfStock(product?: ProductAvailabilitySource | null): boolean {
  return !!product?.lmsProductInfo && product.lmsProductInfo.isInStock === false;
}

export function cannotPurchaseProduct(product?: ProductAvailabilitySource | null): boolean {
  return isCatalogProductUnavailable(product) || isCatalogProductOutOfStock(product);
}
