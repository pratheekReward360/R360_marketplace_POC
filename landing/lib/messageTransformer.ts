import { CurrencyType } from "@/apis/lms/entities";

/**
 * Transforms API error messages to use the correct currency and context terminology
 * Replaces "Points" with the active currency name and "product" with context-specific terms
 *
 * @param message - The original message from API
 * @param currencyType - The active currency type (Points or EDGEMiles)
 * @param itemType - The context type: "product" or "voucher"
 * @returns Transformed message with correct terminology
 */
export function transformApiMessage(
  message: string,
  currencyType: CurrencyType = CurrencyType.Points,
  itemType: "product" | "voucher" = "product"
): string {
  if (!message) return message;

  let transformedMessage = message;

  // Replace currency terminology
  const currencyName = currencyType === CurrencyType.EDGEMiles ? "Miles" : "Points";
  const currencyNameLower = currencyName.toLowerCase();

  // Replace "points" (case-insensitive) with the correct currency
  transformedMessage = transformedMessage.replace(/points/gi, (match) => {
    // Preserve the case of the original match
    if (match === "POINTS") return currencyName.toUpperCase();
    if (match === "Points") return currencyName;
    if (match === "points") return currencyNameLower;
    return currencyName;
  });

  // Replace item type terminology
  const itemTypeName = "Item";
  const itemTypeNameLower = "item";

  // Replace "products" (plural)
  transformedMessage = transformedMessage.replace(/products/gi, (match) => {
    if (match === "PRODUCTS") return `${itemTypeName.toUpperCase()}S`;
    if (match === "Products") return `${itemTypeName}s`;
    if (match === "products") return `${itemTypeNameLower}s`;
    return `${itemTypeName}s`;
  });

  // Replace "product" (singular)
  transformedMessage = transformedMessage.replace(/product/gi, (match) => {
    // Preserve the case of the original match
    if (match === "PRODUCT") return itemTypeName.toUpperCase();
    if (match === "Product") return itemTypeName;
    if (match === "product") return itemTypeNameLower;
    return itemTypeName;
  });

  // Replace "vouchers" (plural) just in case
  transformedMessage = transformedMessage.replace(/vouchers/gi, (match) => {
    if (match === "VOUCHERS") return `${itemTypeName.toUpperCase()}S`;
    if (match === "Vouchers") return `${itemTypeName}s`;
    if (match === "vouchers") return `${itemTypeNameLower}s`;
    return `${itemTypeName}s`;
  });

  // Replace "voucher" (singular) just in case
  transformedMessage = transformedMessage.replace(/voucher/gi, (match) => {
    if (match === "VOUCHER") return itemTypeName.toUpperCase();
    if (match === "Voucher") return itemTypeName;
    if (match === "voucher") return itemTypeNameLower;
    return itemTypeName;
  });

  return transformedMessage;
}

/**
 * Creates a message transformer function with preset currency and item type
 * Useful for creating curry functions for specific contexts
 */
export function createMessageTransformer(
  currencyType: CurrencyType,
  itemType: "product" | "voucher" = "product"
) {
  return (message: string) => transformApiMessage(message, currencyType, itemType);
}
