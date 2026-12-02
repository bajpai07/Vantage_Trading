// Exact comparison of decimal strings, and the high and low of a set of candles by it (M13). No number conversion: the
// digits are compared as text.
import type { CandleItem } from '@vantage/contracts';
import { isZeroDecimal, splitDecimal } from './money';

/** -1, 0 or 1. Both arguments are plain decimal strings; anything else counts as equal. */
export function compareDecimals(a: string, b: string): -1 | 0 | 1 {
  const x = splitDecimal(a);
  const y = splitDecimal(b);
  if (x === null || y === null) return 0;
  const xn = x.negative && !isZeroDecimal(a);
  const yn = y.negative && !isZeroDecimal(b);
  if (xn !== yn) return xn ? -1 : 1;
  const xi = x.int.replace(/^0+/, '');
  const yi = y.int.replace(/^0+/, '');
  const width = x.frac.length > y.frac.length ? x.frac.length : y.frac.length;
  const left = xi + x.frac.padEnd(width, '0');
  const right = yi + y.frac.padEnd(width, '0');
  let c: -1 | 0 | 1 = 0;
  if (xi.length !== yi.length) c = xi.length > yi.length ? 1 : -1;
  else if (left !== right) c = left > right ? 1 : -1;
  if (c === 0 || !xn) return c;
  return c === 1 ? -1 : 1;
}

/** The exact highest high and lowest low (the server's own strings); null without candles. */
export function highLow(candles: readonly CandleItem[]): { high: string; low: string } | null {
  const first = candles[0];
  if (first === undefined) return null;
  let high = first.h;
  let low = first.l;
  for (const c of candles) {
    if (compareDecimals(c.h, high) > 0) high = c.h;
    if (compareDecimals(c.l, low) < 0) low = c.l;
  }
  return { high, low };
}
