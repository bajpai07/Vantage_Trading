// What the portfolio panels pick out of the server's figures (M13 S3). Strings are compared exactly, never calculated.
import type { EquitySnapshot, PortfolioPosition } from '@vantage/contracts';
import { compareDecimals } from './range';

export const EQUITY_RANGES = [
  { key: '1W', days: 7 },
  { key: '1M', days: 31 },
  { key: '3M', days: 92 },
  { key: '1Y', days: 366 },
] as const;
export type EquityRange = (typeof EQUITY_RANGES)[number]['key'];

/** The snapshots dated within the range, counted back from the newest one. */
export function snapshotsIn(
  snapshots: readonly EquitySnapshot[],
  range: EquityRange,
): readonly EquitySnapshot[] {
  const newest = snapshots[snapshots.length - 1];
  const days = EQUITY_RANGES.find((r) => r.key === range)?.days;
  if (newest === undefined || days === undefined) return snapshots;
  const from = new Date(Date.parse(newest.date) - days * 86_400_000).toISOString().slice(0, 10);
  return snapshots.filter((s) => s.date > from);
}

/** The positions with the highest and lowest unrealised percentage the server reports; null without any. */
export function bestAndWorst(
  positions: readonly PortfolioPosition[],
): { best: PortfolioPosition; worst: PortfolioPosition } | null {
  let best: PortfolioPosition | null = null;
  let worst: PortfolioPosition | null = null;
  for (const p of positions) {
    const pct = p.unrealisedPct;
    if (pct === null || pct === undefined) continue;
    if (best === null || compareDecimals(pct, best.unrealisedPct ?? '0') > 0) best = p;
    if (worst === null || compareDecimals(pct, worst.unrealisedPct ?? '0') < 0) worst = p;
  }
  return best === null || worst === null ? null : { best, worst };
}

/** Positions with their own colour in the allocation bar; the rest share the "Other" colour. */
export const ALLOCATION_FILLS = [
  'fill-alloc-1',
  'fill-alloc-2',
  'fill-alloc-3',
  'fill-alloc-4',
  'fill-alloc-5',
] as const;

/**
 * Positions in allocation order: largest market value first (compared as exact decimal text), unpriced ones last. The
 * first five are `top`, the others `rest`. Nothing is added up here.
 */
export function allocationOrder<T extends { symbol: string; marketValue: string | null }>(
  positions: readonly T[],
): { top: T[]; rest: T[] } {
  const sorted = [...positions].sort((a, b) => {
    if (a.marketValue !== null && b.marketValue !== null) {
      const c = compareDecimals(b.marketValue, a.marketValue);
      if (c !== 0) return c;
    } else if (a.marketValue !== b.marketValue) {
      return a.marketValue === null ? 1 : -1;
    }
    return a.symbol.localeCompare(b.symbol);
  });
  return {
    top: sorted.slice(0, ALLOCATION_FILLS.length),
    rest: sorted.slice(ALLOCATION_FILLS.length),
  };
}
