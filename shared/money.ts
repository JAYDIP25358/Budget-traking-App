import { type SupportedCurrency } from "./types.ts";

export function toMinorUnits(majorAmount: number): number {
  if (!Number.isFinite(majorAmount)) return 0;
  return Math.round(majorAmount * 100);
}

export function fromMinorUnits(minorUnits: number): number {
  if (!Number.isFinite(minorUnits)) return 0;
  return Math.round(minorUnits) / 100;
}

export function roundMoney(majorAmount: number): number {
  return fromMinorUnits(toMinorUnits(majorAmount));
}

export function getLocaleForCurrency(currencySymbol: string): string {
  return currencySymbol === "₹" ? "en-IN" : "en-US";
}

export function formatMoneyNumber(
  majorAmount: number,
  currencySymbol: string
): string {
  const locale = getLocaleForCurrency(currencySymbol);
  const absVal = Math.abs(roundMoney(majorAmount));
  const hasDecimals = Math.round(absVal * 100) % 100 !== 0;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(absVal);
}

export function formatMoney(
  majorAmount: number,
  currencySymbol: string,
  options?: { showSign?: boolean; signedZero?: boolean }
): string {
  const rounded = roundMoney(majorAmount);
  const formatted = formatMoneyNumber(rounded, currencySymbol);
  if (rounded < 0) {
    return `-${currencySymbol}${formatted}`;
  }
  if (options?.showSign && (rounded > 0 || options.signedZero)) {
    return `+${currencySymbol}${formatted}`;
  }
  return `${currencySymbol}${formatted}`;
}

export const DEFAULT_EXCHANGE_RATES_FROM_INR: Record<
  SupportedCurrency,
  number
> = {
  "₹": 1,
  $: 1 / 84,
  "€": 1 / 91,
  "£": 1 / 106,
};

export function getDefaultConversionRate(
  fromCurrency: string,
  toCurrency: string
): number {
  if (fromCurrency === toCurrency) return 1;
  const fromInr =
    DEFAULT_EXCHANGE_RATES_FROM_INR[fromCurrency as SupportedCurrency] ?? 1;
  const toInr =
    DEFAULT_EXCHANGE_RATES_FROM_INR[toCurrency as SupportedCurrency] ?? 1;
  const rate = toInr / fromInr;
  return Math.round(rate * 10000) / 10000;
}
