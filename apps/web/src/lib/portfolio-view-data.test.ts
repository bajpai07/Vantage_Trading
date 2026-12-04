import { describe, expect, it } from 'vitest';
import type { EquitySnapshot, PortfolioPosition } from '@vantage/contracts';
import { bestAndWorst, snapshotsIn, allocationOrder } from './portfolio-view-data';

describe('snapshotsIn', () => {
  const all = ['2026-08-01', '2026-10-20', '2026-11-04', '2026-11-05', '2026-11-10'].map(
    (date) => ({ date }) as EquitySnapshot,
  );
  const dates = (r: '1W' | '1M' | '3M' | '1Y'): string[] => snapshotsIn(all, r).map((s) => s.date);
  it('counts back from the newest snapshot', () => {
    expect(dates('1W')).toEqual(['2026-11-04', '2026-11-05', '2026-11-10']);
    expect(dates('1M')).toEqual(['2026-10-20', '2026-11-04', '2026-11-05', '2026-11-10']);
    expect(dates('1Y')).toHaveLength(5);
    expect(snapshotsIn([], '1W')).toEqual([]);
  });
});

describe('bestAndWorst', () => {
  const p = (symbol: string, unrealisedPct: string | null): PortfolioPosition =>
    ({ symbol, unrealisedPct }) as PortfolioPosition;
  it('compares the percentages exactly and skips positions without one', () => {
    const r = bestAndWorst([p('A', '-0.06'), p('B', '10.00'), p('C', '9.99'), p('D', null)]);
    expect([r?.best.symbol, r?.worst.symbol]).toEqual(['B', 'A']);
    expect(bestAndWorst([p('D', null)])).toBeNull();
  });
});

describe('allocationOrder', () => {
  const p = (symbol: string, marketValue: string | null) => ({ symbol, marketValue });

  it('ranks by exact market value and keeps five; the rest go to Other, unpriced last', () => {
    const { top, rest } = allocationOrder([
      p('A', '9.00'),
      p('B', '100.00'),
      p('C', null),
      p('D', '1000.00'),
      p('E', '100.01'),
      p('F', '20.00'),
      p('G', '5.00'),
    ]);
    expect(top.map((x) => x.symbol)).toEqual(['D', 'E', 'B', 'F', 'A']);
    expect(rest.map((x) => x.symbol)).toEqual(['G', 'C']);
  });

  it('has no Other with five or fewer', () => {
    expect(allocationOrder([p('A', '1.00')]).rest).toEqual([]);
  });
});
