import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { CurrencyType } from "@/apis/lms/entities";
import { capitalize } from "es-toolkit";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPoints(points?: number) {
  if (points === undefined || isNaN(points)) {
    return "-";
  }

  return points.toLocaleString("en-IN");
}

export function getCurrencyName(currencyType: CurrencyType) {
  switch (currencyType) {
    case CurrencyType.Points:
      return "Points";
    case CurrencyType.EDGEMiles:
      return "Miles";
    default:
      return undefined;
  }
}

export function shouldShowCurrency(
  currencyType: CurrencyType,
  ifCustomerCanSeePoints: boolean,
  ifCustomerCanSeeMiles: boolean
) {
  switch (currencyType) {
    case CurrencyType.Points:
      return ifCustomerCanSeePoints;
    case CurrencyType.EDGEMiles:
      return ifCustomerCanSeeMiles;
  }
}

export function formatAmount(amount?: number | string, currencySymbol: string = "₹") {
  if (amount === undefined || amount === null) {
    return "-";
  }

  const numericAmount = typeof amount === "string" ? parseFloat(amount) : amount;

  if (isNaN(numericAmount)) {
    return "-";
  }

  const formattedAmount = numericAmount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${currencySymbol} ${formattedAmount}`;
}

export function formatPaiseAmount(amount?: number) {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return "-";
  }

  return (amount / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function titleCase(str: string, separator?: string): string {
  return str
    .toLowerCase()
    .split(separator || /\s+/) // split by whitespace
    .map((word) => capitalize(word)) // es-toolkit helper
    .join(" ");
}
