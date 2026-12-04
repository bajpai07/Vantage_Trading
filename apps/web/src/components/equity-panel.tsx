'use client';

// Panel 1 of the portfolio: equity now, total P&L and the stored daily snapshots as amber columns.
import { useState } from 'react';
import type { EquitySnapshot, PortfolioResponse } from '@vantage/contracts';
import { formatMoney, formatSigned } from '../lib/money';
import { EQUITY_RANGES, snapshotsIn } from '../lib/portfolio-view-data';
import type { EquityRange } from '../lib/portfolio-view-data';
import { EquityLine } from './equity-line';
import { PnlCell } from './money';
import { PfPanel } from './pf-panel';

export function EquityPanel({
  p,
  history,
}: {
  p: PortfolioResponse;
  history: readonly EquitySnapshot[] | null;
}) {
  const [range, setRange] = useState<EquityRange>('3M');
  const first = history?.[0];
  // under two snapshots there is no chart to draw: a low panel with the two figures and why
  if (history === null || history.length < 2)
    return (
      <PfPanel
        n={1}
        id="equity"
        title="Equity curve"
        meta="USD · SIM · daily"
        testId="equity-panel"
        className="pf-compact"
      >
        <div className="px-3 py-1">
          <p className="num text-text-0" data-testid="equity-start-now">
            Start {formatMoney(p.initialCapital)}
            {/* at 1100 px and below the equity figure is already in the strip above */}
            <span className="max-[1100px]:hidden"> · Now {formatMoney(p.equity)}</span>
          </p>
          {history === null ? (
            <p className="text-text-2" data-testid="history-error">
              The equity history is not available right now.
            </p>
          ) : (
            <p className="text-text-2" data-testid="equity-curve-empty">
              The equity curve appears once there are two daily snapshots (one is saved after each
              market close).
            </p>
          )}
        </div>
      </PfPanel>
    );
  return (
    <PfPanel
      n={1}
      id="equity"
      title="Equity curve"
      meta={`USD · SIM · daily${first === undefined ? '' : ` · since ${first.date}`}`}
      testId="equity-panel"
    >
      <div className="term-toolbar">
        <div role="group" aria-label="Equity range" className="flex">
          {EQUITY_RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              className="term-tool"
              aria-pressed={range === r.key}
              onClick={() => setRange(r.key)}
              data-testid={`equity-range-${r.key}`}
            >
              {r.key}
            </button>
          ))}
        </div>
        <span className="num ml-auto text-[length:var(--fs-label)] text-text-2">
          START {formatMoney(p.initialCapital)}
          <span className="max-[1100px]:hidden"> · NOW {formatMoney(p.equity)}</span>
        </span>
      </div>
      {/* hidden at 1100 px and below: the strip above shows the same two figures */}
      <div
        className="flex flex-wrap items-end gap-x-7 gap-y-1 px-3 pt-2 max-[1100px]:hidden"
        data-testid="equity-figures"
      >
        <div>
          <div className="text-[length:var(--fs-label)] tracking-[0.08em] text-text-2">EQUITY</div>
          <div className="num text-[30px] font-semibold leading-8 text-text-0">
            {formatMoney(p.equity)}
          </div>
        </div>
        <div>
          <div className="text-[length:var(--fs-label)] tracking-[0.08em] text-text-2">
            TOTAL P&amp;L
          </div>
          <div className="text-[18px] font-semibold leading-6">
            <PnlCell value={p.totalReturn} />
            {p.totalReturnPct === null || p.totalReturnPct === undefined ? null : (
              <span className="num ml-3 text-text-1">{formatSigned(p.totalReturnPct)}%</span>
            )}
          </div>
        </div>
      </div>
      <div className="px-3 py-2">
        <EquityLine snapshots={snapshotsIn(history, range)} />
      </div>
    </PfPanel>
  );
}
