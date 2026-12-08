// The money at the top of the portfolio (S3b): total equity as the hero, then a thin strip of lifetime figures. Every figure
// is a string the API sent.
import type { ReactNode } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { DASH, formatSigned } from '../lib/money';
import { Money, PnlCell } from './money';

function Item({ label, testId, children }: { label: string; testId: string; children: ReactNode }) {
  return (
    <div data-testid={testId} className="flex items-baseline justify-between gap-3">
      <dt className="text-text-2">{label}</dt>
      <dd className="text-right text-text-0">{children}</dd>
    </div>
  );
}

export function AccountHero({ p }: { p: PortfolioResponse }) {
  return (
    <section aria-label="Account" className="pn px-3 py-2">
      <div data-testid="metric-equity">
        <h2 className="pf-label">Total equity</h2>
        <p className="pf-hero num" title={`Exact: ${p.exact.equity}`}>
          $<Money value={p.equity} />
        </p>
        {p.incomplete ? <p className="text-stale">Excludes positions without a price</p> : null}
      </div>
      <dl className="mt-2">
        <Item label="Total return" testId="metric-total-return">
          {p.totalReturn === null ? (
            <span data-testid="total-return-unavailable" className="num">
              {DASH}
              <span className="sr-only">not available</span>
            </span>
          ) : (
            <>
              <PnlCell value={p.totalReturn} exact={p.exact.totalReturn} />
              {p.totalReturnPct === null || p.totalReturnPct === undefined ? null : (
                <span className="num ml-2 text-text-1">{formatSigned(p.totalReturnPct)}%</span>
              )}
            </>
          )}
        </Item>
        <Item label="Available cash" testId="metric-cash">
          $<Money value={p.cash} exact={p.exact.cash} />
        </Item>
        <Item label="Reserved for open orders" testId="metric-reserved">
          <Money value={p.reservedUsd} exact={p.exact.reservedUsd} />
        </Item>
        <Item label="Invested at cost" testId="metric-invested">
          $<Money value={p.costBasis} exact={p.exact.costBasis} />
        </Item>
      </dl>
      {p.totalReturn === null ? (
        <p className="text-text-2">
          Total return is not available while some positions have no price.
        </p>
      ) : null}
    </section>
  );
}

function Stat({ label, testId, children }: { label: string; testId: string; children: ReactNode }) {
  return (
    <div data-testid={testId} className="flex items-baseline gap-2">
      <dt className="pf-label">{label}</dt>
      <dd className="num text-text-0">{children}</dd>
    </div>
  );
}

export function StatsStrip({ p }: { p: PortfolioResponse }) {
  return (
    <dl className="pf-strip" data-testid="stats-strip">
      <Stat label="Realised P&L" testId="metric-realised">
        <PnlCell value={p.realisedPnl} exact={p.exact.realisedPnl} />
      </Stat>
      <Stat label="Unrealised P&L" testId="metric-unrealised">
        <PnlCell value={p.unrealisedPnl} exact={p.exact.unrealisedPnl} />
      </Stat>
      <Stat label="Fees paid" testId="metric-fees">
        <Money value={p.fees} exact={p.exact.fees} />
      </Stat>
    </dl>
  );
}
