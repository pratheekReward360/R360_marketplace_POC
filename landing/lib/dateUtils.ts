import { format, differenceInDays } from "date-fns";

export function formatDateDDMMYYYY(date: number | string | Date | null | undefined): string {
  if (!date) return "";
  if (typeof date === "number") {
    date = new Date(date);
  } else if (typeof date === "string") {
    date = new Date(Date.parse(date));
  }
  return format(date, "dd-MM-yyyy");
}

export function formatDateHumanized(date: number | string | Date | null | undefined): string {
  if (!date) {
    return "";
  }

  if (typeof date === "number") {
    date = new Date(date);
  } else if (typeof date === "string") {
    date = new Date(Date.parse(date));
  }

  return format(date, "MMM dd, yyyy");
}

export function formatDateTimeHumanized(date: number | string | Date | null | undefined): string {
  if (!date) {
    return "";
  }

  if (typeof date === "number") {
    date = new Date(date);
  } else if (typeof date === "string") {
    date = new Date(Date.parse(date));
  }

  return format(date, "MMM dd, yyyy, hh:mm a");
}

/** Format for last login: "01:04 PM, 09 Mar 26" */
export function formatLastLoginDate(date: number | string | Date | null | undefined): string {
  if (!date) return "";
  if (typeof date === "number") {
    date = new Date(date);
  } else if (typeof date === "string") {
    date = new Date(Date.parse(date));
  }
  return format(date, "hh:mm a, dd MMM yy");
}

/** Format for points summary transactions: "14 MAR '25" */
export function formatTransactionDateShort(
  date: number | string | Date | null | undefined
): string {
  if (!date) return "";
  if (typeof date === "number") {
    date = new Date(date);
  } else if (typeof date === "string") {
    date = new Date(Date.parse(date));
  }
  return format(date, "dd MMM ''yy").toUpperCase();
}

/** Format for order history: "23 Aug '25" */
export function formatOrderDateShort(date: number | string | Date | null | undefined): string {
  if (!date) return "";
  if (typeof date === "number") {
    date = new Date(date);
  } else if (typeof date === "string") {
    date = new Date(Date.parse(date));
  }
  return format(date, "dd MMM ''yy");
}

export function isWithinSevenDays(date: number | string | Date | null | undefined): boolean {
  if (!date) return false;
  let d: Date;
  if (typeof date === "number") {
    d = new Date(date);
  } else if (typeof date === "string") {
    d = new Date(Date.parse(date));
  } else {
    d = date;
  }
  const now = new Date();
  return differenceInDays(now, d) <= 7;
}
