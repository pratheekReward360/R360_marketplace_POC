import { CurrencyType } from "@/apis/lms/entities";
import { properPath } from "./pathUtils";

/**
 * Currency icon paths mapping
 */
export const CURRENCY_ICON_PATHS = {
  [CurrencyType.Points]: "/assets/points_coin.webp",
  [CurrencyType.EDGEMiles]: "/assets/miles_coin.webp",
} as const;

/**
 * Get the icon path for a given currency type
 * @param currency - The currency type (Points or EDGEMiles)
 * @returns The path to the currency icon, or undefined if currency is not recognized
 */
export function getCurrencyIconPath(currency?: CurrencyType): string {
  if (!currency) {
    return properPath(CURRENCY_ICON_PATHS[CurrencyType.Points]);
  }
  return properPath(CURRENCY_ICON_PATHS[currency]);
}

/**
 * Get the alt text for a currency icon
 * @param currency - The currency type (Points or EDGEMiles)
 * @returns The alt text for the currency icon
 */
export function getCurrencyIconAlt(currency?: CurrencyType): string {
  if (currency === CurrencyType.EDGEMiles) {
    return "Miles";
  }
  return "Points";
}
