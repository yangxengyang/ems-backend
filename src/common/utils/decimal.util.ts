/**
 * MySQL DECIMAL(5,1) columns are returned as strings by mysql2 to preserve exactness.
 * Convert safely to 1-decimal numbers via integer tenths to avoid floating-point drift.
 */
export function toTenths(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid decimal value: ${String(value)}`);
  }
  return Math.round(parsed * 10);
}

export function fromTenthsToNumber(tenths: number): number {
  return Number((tenths / 10).toFixed(1));
}

export function fromTenthsToDecimalString(tenths: number): string {
  return (tenths / 10).toFixed(1);
}

export function decimalToNumber(value: string | number | null | undefined): number {
  return fromTenthsToNumber(toTenths(value));
}

export function numberToDecimalString(value: number): string {
  return fromTenthsToDecimalString(toTenths(value));
}
