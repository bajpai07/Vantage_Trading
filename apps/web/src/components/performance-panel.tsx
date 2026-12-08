// Panel 3: lifetime figures the server computes exactly. A row that is zero or empty is dimmed. There is no fill count,
// drawdown or ratio: the server does not provide them.
import type { ReactNode } from 'react';
import type { PortfolioPosition, PortfolioResponse } from '@vantage/contracts';
import { DASH, formatMoney, formatSigned, isZeroDecimal } from '../lib/money';
import { bestAndWorst } from '../lib/portfolio-view-data';
import { PnlCell } from './money';
import { PfPanel } from './pf-panel';

const pct = (v: string | null | undefined): string =>
  v === null || v === undefined ? DASH : `${formatSigned(v)}%`;

const quiet = (v: string | null | undefined): boolean =>
  v === null || v === undefined || isZeroDecimal(v);

const named = (p: PortfolioPosition | undefined): ReactNode =>
  p === undefined ? (
    DASH
  ) : (
    <span className="num">
      {p.symbol} {pct(p.unrealisedPct)}
    </span>
  );

export function PerformancePanel({ p }: { p: PortfolioResponse }) {
  const ends = bestAndWorst(p.positions);
  // label, value, dimmed
  const rows: ReadonlyArray<readonly [string, ReactNode, boolean]> = [
    [
      'Total return',
      <span key="v" className="num">
        {pct(p.totalReturnPct)}
      </span>,
      quiet(p.totalReturnPct),
    ],
    ['Realised P&L', <PnlCell key="v" value={p.realisedPnl} />, quiet(p.realisedPnl)],
    ['Unrealised P&L', <PnlCell key="v" value={p.unrealisedPnl} />, quiet(p.unrealisedPnl)],
    [
      'Fees paid',
      <span key="v" className="num">
        {formatMoney(p.fees)}
      </span>,
      quiet(p.fees),
    ],
    ['Best open position', named(ends?.best), ends === null || ends === undefined],
    ['Worst open position', named(ends?.worst), ends === null || ends === undefined],
  ];
  return (
    <PfPanel n={3} id="performance" title="Performance" meta="Lifetime" testId="performance-panel">
      <dl className="px-3 py-1">
        {rows.map(([label, value, dim]) => (
          <div
            key={label}
            data-dim={dim ? 'true' : 'false'}
            className={`flex justify-between gap-3 border-b border-line-soft leading-6 last:border-0 ${dim ? 'pf-dim' : ''}`}
          >
            <dt className="text-text-2">{label}</dt>
            <dd className="text-right text-text-0">{value}</dd>
          </div>
        ))}
      </dl>
    </PfPanel>
  );
}
