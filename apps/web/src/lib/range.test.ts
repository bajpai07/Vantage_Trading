import { describe, expect, it } from 'vitest';
import { compareDecimals } from './range';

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
