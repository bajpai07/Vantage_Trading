// D-128: the display figures. The total is whatever the posting recipe's CASH leg says; percentages round once.
import { describe, expect, it } from 'vitest';
import { buyFillLegs } from './index.js';
import { dayRange, fillCashTotal, percentOf } from './totals.js';

describe('fillCashTotal', () => {
  it('golden: BUY 0.001 BTC-USD filled at 90,055.01 with fee 0.09005501 costs 90.14506501', () => {
    const input = { qty: '0.001', price: '90055.01', fee: '0.09005501' };
    expect(fillCashTotal({ side: 'BUY', ...input })).toBe('90.14506501');
    // the same number the real posting moves out of CASH
    const cash = buyFillLegs(input).find((l) => l.ledgerAccountType === 'CASH');
    expect(cash?.amount).toBe('-90.14506501');
  });
  it('a SELL pays the notional less the fee', () => {
    expect(fillCashTotal({ side: 'SELL', qty: '10', price: '189.95', fee: '0.25' })).toBe(
      '1899.25',
    );
  });
});

describe('percentOf: 2 dp, HALF_EVEN, rounded once', () => {
  it.each([
    ['1', '3', '33.33'],
    ['2', '3', '66.67'],
    ['0.125', '100', '0.12'],
    ['0.135', '100', '0.14'],
    ['-0.13', '225.14', '-0.06'],
    ['10', '10000', '0.10'],
    ['0', '5', '0.00'],
  ])('%s of %s is %s', (part, whole, out) => {
    expect(percentOf(part, whole)).toBe(out);
  });
  it('has no answer without a value or a positive whole', () => {
    expect(percentOf(null, '1')).toBeNull();
    expect(percentOf('1', null)).toBeNull();
    expect(percentOf('1', '0')).toBeNull();
    expect(percentOf('1', '-2')).toBeNull();
  });
});

describe('dayRange', () => {
  const now = new Date('2026-11-10T15:00:00.000Z');
  const c = (t: string, h: string, l: string) => ({ t, h, l });
  it('takes the exact extremes of the last 24 hours, as the strings it was given', () => {
    const candles = [
      c('2026-11-09T15:00:00.000Z', '999', '1'), // opened 24 hours ago: out
      c('2026-11-09T15:15:00.000Z', '9.50', '9.05'),
      c('2026-11-10T12:00:00.000Z', '10.00000001', '9.10'),
      c('2026-11-10T15:00:00.000Z', '10.00', '9.049999'),
    ];
    expect(dayRange(candles, now)).toEqual({ high: '10.00000001', low: '9.049999' });
  });
  it('is null without a candle in the window', () => {
    expect(dayRange([], now)).toBeNull();
    expect(dayRange([c('2026-11-08T15:00:00.000Z', '2', '1')], now)).toBeNull();
  });
});
