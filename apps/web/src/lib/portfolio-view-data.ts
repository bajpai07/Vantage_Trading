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
