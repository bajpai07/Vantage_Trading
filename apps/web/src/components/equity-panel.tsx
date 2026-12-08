'use client';

// Panel 1 of the portfolio, beside the hero: the stored daily snapshots as a curve. With fewer than two there is no curve:
// the chart area keeps its size with a dashed line at the starting balance.
import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { EquitySnapshot, PortfolioResponse } from '@vantage/contracts';
import { formatMoney } from '../lib/money';
import { EQUITY_RANGES, snapshotsIn } from '../lib/portfolio-view-data';
import type { EquityRange } from '../lib/portfolio-view-data';
import { EquityDetails, equitySummary } from './equity-details';
import { PfPanel } from './pf-panel';

const EquityChart = dynamic(() => import('./equity-chart'), { ssr: false });

export function EquityPanel({
  p,
  history,
}: {
  p: PortfolioResponse;
  history: readonly EquitySnapshot[] | null;
}) {
  const [range, setRange] = useState<EquityRange>('3M');
  const first = history?.[0];
  const shown = history === null ? [] : snapshotsIn(history, range);
  const drawable = history !== null && history.length >= 2;
  return (
    <PfPanel
      n={1}
      id="equity"
      title="Equity curve"
      meta={`USD · SIM · daily${first === undefined || !drawable ? '' : ` · since ${first.date}`}`}
      testId="equity-panel"
    >
      {drawable ? (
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
        </div>
      ) : null}
      {drawable && shown.length >= 2 ? (
        <>
          <div className="pf-chart" data-testid="equity-curve">
            <EquityChart snapshots={shown} start={p.initialCapital} label={equitySummary(shown)} />
          </div>
          <EquityDetails snapshots={shown} />
        </>
      ) : (
        <div className="pf-chart relative" data-testid="equity-baseline">
          <div
            aria-hidden="true"
            className="absolute inset-x-2 top-1/2 border-t border-dashed border-text-3"
          />
          <p
            className="num absolute left-2 top-1/2 -translate-y-full pb-1 text-text-2"
            data-testid="equity-start"
          >
            Start {formatMoney(p.initialCapital)}
          </p>
          <p
            className="absolute inset-x-2 top-1/2 pt-2 text-center text-[length:var(--fs-label)] uppercase tracking-[0.08em] text-text-2"
            data-testid={history === null ? 'history-error' : 'equity-curve-empty'}
          >
            {history === null
              ? 'The equity history is not available right now.'
              : 'Awaiting first daily snapshot'}
          </p>
        </div>
      )}
    </PfPanel>
  );
}
