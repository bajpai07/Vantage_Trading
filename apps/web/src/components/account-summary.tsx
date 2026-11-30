// The account strip at the top of the portfolio, in the manner of a trading platform: the headline figures side by side
// in one panel, then a thin bar of where the money is. Every figure is a string the API sent; only the widths of the bar
// are computed, from exact integers, in lib/chart.ts.
import type { ReactNode } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { shareWidths } from '../lib/chart';
import { DASH, formatMoney } from '../lib/money';
import { Money, PnlCell } from './money';

const BAR = 1000;

function Cell({
  label,
  testId,
  children,
  note,
  className = '',
}: {
  label: string;
  testId: string;
  children: ReactNode;
  note: ReactNode;
  className?: string;
}) {
  return (
    <div data-testid={testId} className={`min-w-0 bg-bg-1 px-4 py-3.5 md:px-5 ${className}`}>
      <div className="text-[12px] text-text-3">{label}</div>
      <div className="num mt-1 text-[22px] font-semibold leading-7 tracking-[-0.015em] text-text-0">
        {children}
      </div>
      <div className="mt-1 text-[12px] leading-4 text-text-3">{note}</div>
    </div>
  );
}

function Allocation({ p }: { p: PortfolioResponse }) {
  const parts = [
    { name: 'Cash', value: p.cash, fill: 'fill-accent', dot: 'bg-accent' },
    { name: 'Held for orders', value: p.reservedUsd, fill: 'fill-warn', dot: 'bg-warn' },
    { name: 'Positions', value: p.positionsValue, fill: 'fill-gain', dot: 'bg-gain' },
  ];
  const widths = shareWidths(
    parts.map((x) => x.value),
    BAR,
  );
  let x = 0;
  return (
    <div className="border-t border-line px-4 py-3 md:px-5" data-testid="allocation">
      <h2 className="sr-only">Where your money is</h2>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(BAR)} 6`}
        preserveAspectRatio="none"
        className="h-1.5 w-full overflow-hidden rounded-sm bg-bg-3"
      >
        {widths === null
          ? null
          : parts.map((part, i) => {
              const w = widths[i] ?? 0;
              const at = x;
              x += w;
              return (
                <rect key={part.name} x={at} y="0" width={w} height="6" className={part.fill} />
              );
            })}
      </svg>
      <dl className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1.5 text-[12px]">
        {parts.map((part) => (
          <div key={part.name} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2 rounded-sm ${part.dot}`} />
            <dt className="text-text-3">{part.name}</dt>
            <dd className="num font-medium text-text-1">${formatMoney(part.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AccountSummary({ p }: { p: PortfolioResponse }) {
  const open = p.positions.length;
  const equity = formatMoney(p.equity);
  return (
    <div className="card overflow-hidden">
      {/* 1 px gaps over the line colour draw the dividers, at any number of columns */}
      <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
        <div data-testid="metric-equity" className="min-w-0 bg-bg-1 px-4 py-3.5 md:px-5">
          <div className="text-[12px] text-text-3">Total equity</div>
          <div className="num mt-1 text-[32px] font-semibold leading-10 tracking-[-0.025em] text-text-0">
            <span title={`Exact: ${p.exact.equity}`}>${equity}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2" data-testid="metric-total-return">
            {p.totalReturn === null ? (
              <span data-testid="total-return-unavailable" className="pill num">
                {DASH}
                <span className="sr-only">not available</span>
              </span>
            ) : (
              <PnlCell value={p.totalReturn} exact={p.exact.totalReturn} pill />
            )}
            <span className="text-[12px] text-text-3">total return</span>
          </div>
          {p.incomplete ? (
            <p className="mt-1 text-[12px] text-stale">Excludes positions without a price</p>
          ) : null}
          {p.totalReturn === null ? (
            <p className="mt-1 text-[12px] text-text-3">
              Total return is not available while some positions have no price.
            </p>
          ) : null}
        </div>
        <Cell
          label="Available cash"
          testId="metric-cash"
          note={
            <span data-testid="metric-reserved">
              Reserved for open orders{' '}
              <span className="text-text-2">
                <Money value={p.reservedUsd} exact={p.exact.reservedUsd} />
              </span>
            </span>
          }
        >
          $<Money value={p.cash} exact={p.exact.cash} />
        </Cell>
        <Cell
          label="Invested (at cost)"
          testId="metric-invested"
          note={
            <>
              <span>
                {String(open)} open position{open === 1 ? '' : 's'}
              </span>
              {' · '}
              <span data-testid="metric-realised">
                Realised P&amp;L <PnlCell value={p.realisedPnl} exact={p.exact.realisedPnl} />
              </span>
            </>
          }
        >
          $<Money value={p.costBasis} exact={p.exact.costBasis} />
        </Cell>
        <Cell
          label="Unrealised P&L"
          testId="metric-unrealised"
          note={
            <span data-testid="metric-fees">
              Fees paid{' '}
              <span className="text-text-2">
                <Money value={p.fees} exact={p.exact.fees} />
              </span>
            </span>
          }
        >
          <PnlCell value={p.unrealisedPnl} exact={p.exact.unrealisedPnl} />
        </Cell>
      </div>
      <Allocation p={p} />
      <p className="border-t border-line px-4 py-2 text-[11px] text-text-3 md:px-5">
        Virtual money. Starting balance{' '}
        <span className="num">${formatMoney(p.initialCapital)}</span>. Prices are simulated.
      </p>
    </div>
  );
}
