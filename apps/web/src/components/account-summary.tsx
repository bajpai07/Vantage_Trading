// The money at the top of the portfolio (S3b): total equity as the hero, then a thin strip of lifetime figures. Every figure
// is a string the API sent.
import type { ReactNode } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { DASH, formatMoney, formatSigned } from '../lib/money';
import { Money, PnlCell } from './money';

function Cell({
  label,
  testId,
  children,
  big = false,
}: {
  label: string;
  testId: string;
  children: ReactNode;
  big?: boolean;
}) {
  return (
    <div data-testid={testId} className="pf-cell">
      <dt className="text-[15px] font-medium text-text-2">{label}</dt>
      <dd className={`num mt-1 font-semibold text-text-0 ${big ? 'text-[28px]' : 'text-[22px]'}`}>
        {children}
      </dd>
    </div>
  );
}

export function AccountHero({ p }: { p: PortfolioResponse }) {
  return (
    <section aria-label="Account" className="pn pf-summary">
      <h2 className="pf-summary-title">Portfolio value</h2>
      <dl className="pf-summary-grid">
        <Cell label="Current value" testId="metric-equity" big>
          <span title={`Exact: ${p.exact.equity}`}>${formatMoney(p.equity)}</span>
          {p.incomplete ? (
            <span className="mt-1 block font-sans text-[12px] font-normal text-stale">
              Excludes positions without a price
            </span>
          ) : null}
        </Cell>
        <Cell label="Invested at cost" testId="metric-invested">
          $<Money value={p.costBasis} exact={p.exact.costBasis} />
        </Cell>
        <Cell label="Gain / loss" testId="metric-total-return">
          {p.totalReturn === null ? (
            <span data-testid="total-return-unavailable">
              {DASH}
              <span className="sr-only">not available</span>
            </span>
          ) : (
            <>
              <PnlCell value={p.totalReturn} exact={p.exact.totalReturn} />
              {p.totalReturnPct === null || p.totalReturnPct === undefined ? null : (
                <span className="num ml-3 text-[16px] text-text-1 max-md:ml-0 max-md:block">
                  {formatSigned(p.totalReturnPct)}%
                </span>
              )}
            </>
          )}
        </Cell>
        <Cell label="Available cash" testId="metric-cash">
          $<Money value={p.cash} exact={p.exact.cash} />
        </Cell>
        <Cell label="Reserved for open orders" testId="metric-reserved">
          <Money value={p.reservedUsd} exact={p.exact.reservedUsd} />
        </Cell>
      </dl>
      {p.totalReturn === null ? (
        <p className="px-6 pb-4 text-text-2">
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
