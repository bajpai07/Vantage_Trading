// Panel 3: lifetime figures the server computes exactly. There is no fill count, drawdown or ratio: the server does not
// provide them.
import type { ReactNode } from 'react';
import type { PortfolioPosition, PortfolioResponse } from '@vantage/contracts';
import { DASH, formatMoney, formatSigned } from '../lib/money';
import { bestAndWorst } from '../lib/portfolio-view-data';
import { PnlCell } from './money';
import { PfPanel } from './pf-panel';

const pct = (v: string | null | undefined, signed = true): string =>
  v === null || v === undefined ? DASH : `${signed ? formatSigned(v) : v}%`;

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
  const rows: ReadonlyArray<readonly [string, ReactNode]> = [
    [
      'Total return',
      <span key="v" className="num">
        {pct(p.totalReturnPct)}
      </span>,
    ],
    ['Realised P&L', <PnlCell key="v" value={p.realisedPnl} />],
    ['Unrealised P&L', <PnlCell key="v" value={p.unrealisedPnl} />],
    [
      'Fees paid',
      <span key="v" className="num">
        {formatMoney(p.fees)}
      </span>,
    ],
    ['Best open position', named(ends?.best)],
    ['Worst open position', named(ends?.worst)],
    [
      'Cash weight',
      <span key="v" className="num">
        {pct(p.cashPct, false)}
      </span>,
    ],
    [
      'Held for orders',
      <span key="v" className="num text-accent">
        {formatMoney(p.reservedUsd)}
      </span>,
    ],
    [
      'Start balance',
      <span key="v" className="num">
        {formatMoney(p.initialCapital)}
      </span>,
    ],
  ];
  return (
    <PfPanel n={3} id="performance" title="Performance" meta="Lifetime" testId="performance-panel">
      <dl className="px-3 py-1">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-3 border-b border-line-soft leading-6 last:border-0"
          >
            <dt className="text-text-2">{label}</dt>
            <dd className="text-right text-text-0">{value}</dd>
          </div>
        ))}
      </dl>
    </PfPanel>
  );
}
