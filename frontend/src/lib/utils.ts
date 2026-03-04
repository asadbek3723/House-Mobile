import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format price — UZS rounded to nearest 1000, USD/other to 1 decimal max.
 */
export function formatPrice(price: number, currency: string = "so'm"): string {
  // Determine if USD-like (symbol prefix)
  const isUSD = currency === "$" || currency === "USD";

  if (isUSD) {
    // Round to 1 decimal: 41.76 → 41.8, 5.0 → 5
    const rounded = Math.round(price * 10) / 10;
    const decimals = rounded % 1 === 0 ? 0 : 1;
    const formatted = new Intl.NumberFormat("uz-UZ", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(rounded);
    return `$${formatted}`;
  }

  // UZS and other sum-like: round to nearest 1000
  const rounded = Math.round(price / 1000) * 1000;
  return new Intl.NumberFormat("uz-UZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded) + ` ${currency}`;
}

export const formatCurrency = formatPrice;

/**
 * Format price without currency
 */
export function formatPriceNumber(price: number): string {
  return new Intl.NumberFormat("uz-UZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

/**
 * Format currency symbol based on currency code
 */
export function formatCurrencySymbol(currency: string = "UZS"): string {
  if (currency === "USD") {
    return "$";
  }
  return "so'm";
}
