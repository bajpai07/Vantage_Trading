// The account strip at the top of the portfolio: the headline figures on one dense line. Every figure is a string the API
// sent.
import type { ReactNode } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { DASH, formatMoney } from '../lib/money';
import { Money, PnlCell } from './money';

function Item({ label, testId, children }: { label: string; testId: string; children: ReactNode }) {
  return (
    <div data-testid={testId} className="flex flex-wrap items-baseline gap-x-2">
      <span className="cond uppercase tracking-[0.08em] text-accent">{label}</span>
      <span className="text-text-0">{children}</span>
    </div>
  );
}

export function AccountSummary({ p }: { p: PortfolioResponse }) {
  const open = p.positions.length;
  return (
    <div className="border-y border-line bg-bg-1 px-2 py-1">
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <Item label="Total equity" testId="metric-equity">
          <span className="num font-semibold" title={`Exact: ${p.exact.equity}`}>
            $<Money value={p.equity} />
          </span>
          {p.incomplete ? (
            <span className="ml-2 text-stale">Excludes positions without a price</span>
          ) : null}
        </Item>
        <Item label="Total return" testId="metric-total-return">
          {p.totalReturn === null ? (
            <span data-testid="total-return-unavailable" className="num">
              {DASH}
              <span className="sr-only">not available</span>
            </span>
          ) : (
            <PnlCell value={p.totalReturn} exact={p.exact.totalReturn} />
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
          <span className="ml-2 text-text-2">
            {String(open)} open position{open === 1 ? '' : 's'}
          </span>
        </Item>
        <Item label="Unrealised P&L" testId="metric-unrealised">
          <PnlCell value={p.unrealisedPnl} exact={p.exact.unrealisedPnl} />
        </Item>
        <Item label="Realised P&L" testId="metric-realised">
          <PnlCell value={p.realisedPnl} exact={p.exact.realisedPnl} />
        </Item>
        <Item label="Fees paid" testId="metric-fees">
          <Money value={p.fees} exact={p.exact.fees} />
        </Item>
      </div>
      {p.totalReturn === null ? (
        <p className="text-text-2">
          Total return is not available while some positions have no price.
        </p>
      ) : null}
      <p className="text-text-2">
        Virtual money. Starting balance{' '}
        <span className="num">${formatMoney(p.initialCapital)}</span>. Prices are simulated.
      </p>
    </div>
  );
}
