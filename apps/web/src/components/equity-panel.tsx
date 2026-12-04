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
          START {formatMoney(p.initialCapital)} · NOW {formatMoney(p.equity)}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-x-7 gap-y-1 px-3 pt-2">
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
        {history === null ? (
          <p className="text-text-2" data-testid="history-error">
            The equity history is not available right now.
          </p>
        ) : (
          <EquityLine snapshots={snapshotsIn(history, range)} />
        )}
      </div>
    </PfPanel>
  );
}
