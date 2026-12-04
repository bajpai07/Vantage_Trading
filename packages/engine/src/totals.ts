// Read-only figures for display (D-128). Nothing here posts anything: the cash total of an order is READ OUT of the very
// posting recipes the real order uses (so there is no second formula), and percentages are exact decimals divided once.
import { compare, div, isZero, mul, negate, parse, sign } from '@vantage/money';
import { buyFillLegs, sellFillLegs } from './index.js';

/**
 * The highest high and lowest low (the very strings given) of the candles that opened within the 24 hours up to `now`.
 * Null without one. Exact decimal comparison (D-131).
 */
export function dayRange(
  candles: ReadonlyArray<{ readonly t: string; readonly h: string; readonly l: string }>,
  now: Date,
): { high: string; low: string } | null {
  const from = now.getTime() - 86_400_000;
  let range: { high: string; low: string } | null = null;
  for (const c of candles) {
    const at = Date.parse(c.t);
    if (at <= from || at > now.getTime()) continue;
    if (range === null) range = { high: c.h, low: c.l };
    else {
      if (compare(parse(c.h), parse(range.high)) > 0) range.high = c.h;
      if (compare(parse(c.l), parse(range.low)) < 0) range.low = c.l;
    }
  }
  return range;
}

/** The one rounding rule of every percentage the API returns: 2 decimal places, HALF_EVEN. */
export const PERCENT_DP = 2;

/**
 * The cash an order moves if it fills at these terms: for a BUY what it costs (notional plus fee), for a SELL what it
 * pays out (notional less fee). Taken from the CASH leg of buyFillLegs / sellFillLegs, as a canonical decimal string.
 */
export function fillCashTotal(input: {
  readonly side: 'BUY' | 'SELL';
  readonly qty: string;
  readonly price: string;
  readonly fee: string;
}): string {
  const { side, qty, price, fee } = input;
  // the basis of a sale does not enter its CASH leg
  const legs =
    side === 'BUY'
      ? buyFillLegs({ qty, price, fee })
      : sellFillLegs({ qty, price, fee, basis: '0' });
  const cash = legs.find((l) => l.ledgerAccountType === 'CASH');
  if (cash === undefined) return '0';
  const amount = parse(cash.amount);
  return (sign(amount) < 0 ? negate(amount) : amount).toCanonicalString();
}

/**
 * part / whole x 100 as a fixed 2 dp string, HALF_EVEN, rounded once. Null when there is no answer: a missing value or a
 * whole that is zero or less.
 */
export function percentOf(part: string | null, whole: string | null): string | null {
  if (part === null || whole === null) return null;
  const w = parse(whole);
  if (isZero(w) || compare(w, parse('0')) < 0) return null;
  return div(mul(parse(part), parse('100')), w, PERCENT_DP, 'HALF_EVEN').toScaleString(PERCENT_DP);
}
