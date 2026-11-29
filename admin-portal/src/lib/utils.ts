import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type AdminCurrency = 'INR' | 'USD';
export const DEFAULT_USD_INR_RATE = 92.94;

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function convertInrAmount(
  amountInr: number | string,
  currency: AdminCurrency = 'INR',
  usdInrRate = DEFAULT_USD_INR_RATE
): number {
  const num = typeof amountInr === 'string' ? parseFloat(amountInr) : Number(amountInr);
  if (isNaN(num)) return 0;
  if (currency === 'USD') {
    const safeRate = usdInrRate > 1 ? usdInrRate : DEFAULT_USD_INR_RATE;
    return num / safeRate;
  }
  return num;
}

export function formatCurrency(
  amount: number | string,
  currency: string = 'INR',
  usdInrRate = DEFAULT_USD_INR_RATE,
  options?: { compact?: boolean; alreadyConverted?: boolean }
): string {
  const rawNum = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
  const safeNum = isNaN(rawNum) ? 0 : rawNum;

  const isUsd = currency.toUpperCase() === 'USD';
  const finalVal =
    isUsd && !options?.alreadyConverted
      ? convertInrAmount(safeNum, 'USD', usdInrRate)
      : safeNum;

  if (options?.compact) {
    const abs = Math.abs(finalVal);
    const symbol = isUsd ? '$' : '₹';
    if (abs === 0) return `${symbol}0`;
    if (abs >= 1000) {
      const kVal = finalVal / 1000;
      return `${symbol}${kVal.toFixed(Math.abs(kVal) >= 10 ? 0 : 1)}k`;
    }
    return isUsd ? `${symbol}${finalVal.toFixed(0)}` : `${symbol}${Math.round(finalVal)}`;
  }

  return new Intl.NumberFormat(isUsd ? 'en-US' : 'en-IN', {
    style: 'currency',
    currency: isUsd ? 'USD' : 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(finalVal);
}

export function formatDate(dateString: string | number | Date): string {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return String(dateString);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function truncate(text: string, max = 40): string {
  if (!text) return '';
  return text.length > max ? text.slice(0, max) + '...' : text;
}
