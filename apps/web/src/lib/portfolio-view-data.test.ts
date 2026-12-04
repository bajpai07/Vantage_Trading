import { describe, expect, it } from 'vitest';
import type { EquitySnapshot, PortfolioPosition } from '@vantage/contracts';
import { bestAndWorst, snapshotsIn } from './portfolio-view-data';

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
