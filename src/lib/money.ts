/**
 * Integer DZD money utilities.
 * All financial values MUST be stored and computed as exact integer DZD (bigint in Postgres).
 * Floating-point numbers (e.g., 1500.5) are strictly rejected.
 */

export type DzdAmount = bigint;

export function toDzd(value: number | bigint | string): DzdAmount {
  if (typeof value === 'bigint') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new RangeError(`DZD amount must be a safe integer, received: ${value}`);
    }
    return BigInt(value);
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new RangeError(`DZD amount string must represent an integer, received: "${value}"`);
  }
  return BigInt(trimmed);
}

export function addDzd(a: DzdAmount, b: DzdAmount): DzdAmount {
  return a + b;
}

export function subtractDzd(a: DzdAmount, b: DzdAmount): DzdAmount {
  return a - b;
}

export function formatDzd(amount: DzdAmount, locale: 'ar' | 'fr' | 'en' = 'fr'): string {
  const intlLocale = locale === 'ar' ? 'ar-DZ' : locale === 'fr' ? 'fr-DZ' : 'en-US';
  return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 0 }).format(amount)} DZD`;
}
