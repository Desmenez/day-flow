/** What the user typed, times the rate. Nothing if it isn't an amount. */
export function convert(written: string, rate: number): number | undefined {
  const latin = written.replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - 0x0e50));
  const text = latin.replace(/[,\s]/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) * rate : undefined;
}

/** Two decimals, but more for something as small as one dong in baht. */
export const formatMoney = (value: number): string =>
  new Intl.NumberFormat(
    'en-GB',
    value > 0 && value < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 2 },
  ).format(value);
