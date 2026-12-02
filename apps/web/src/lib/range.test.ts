import { describe, expect, it } from 'vitest';
import type { CandleItem } from '@vantage/contracts';
import { compareDecimals, highLow } from './range';

describe('compareDecimals', () => {
  it.each([
    ['2', '10', -1],
    ['10.5', '10.50', 0],
    ['0.00000002', '0.00000001', 1],
    ['-3', '2', -1],
    ['-3', '-2', -1],
    ['-0', '0', 0],
    ['12345678901234567890.1', '12345678901234567890.09', 1],
    ['007', '7', 0],
  ])('%s against %s is %i', (a, b, out) => {
    expect(compareDecimals(a as string, b as string)).toBe(out);
  });
});

describe('highLow', () => {
  it('returns the exact strings of the highest high and lowest low', () => {
    const c = (h: string, l: string): CandleItem => ({ h, l }) as CandleItem;
    expect(highLow([c('9.90', '9.10'), c('10.00', '9.50'), c('9.99', '8.999')])).toEqual({
      high: '10.00',
      low: '8.999',
    });
    expect(highLow([])).toBeNull();
  });
});
