'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PortfolioResponse } from '@vantage/contracts';
import type { EquitySnapshot, PortfolioPosition } from '@vantage/contracts';
import { clientGet } from '../lib/client-api';
import { useIsPhone } from '../lib/use-is-phone';
import { describeFailure } from '../lib/errors';
import type { FailureMessage } from '../lib/errors';
import { formatUtc, formatUtcShort } from '../lib/format';
import { DASH, formatMoney, formatPrice, formatQty, isZeroDecimal } from '../lib/money';
import { AllocationPanel } from './allocation-panel';
import { ContributionPanel } from './contribution-panel';
import { EquityPanel } from './equity-panel';
import { LotsPanel } from './lots-panel';
import { PerformancePanel } from './performance-panel';
import { PfPanel } from './pf-panel';
import { AccountHero, StatsStrip } from './account-summary';
import { MarketList } from './market-list';
import { FreshnessBadge } from './freshness-badge';
import { Money, PnlCell } from './money';
import { Alert, EmptyState } from './ui';

/**
 * The portfolio screen. Everything shown is a string from the API, validated against the contract, displayed as
 * received. First paint comes from the server; then it refreshes itself every `pollMs` while the tab is visible and
 * stops while it is hidden (D-67). A failed refresh keeps the last data on screen, says so, and shows how old it is.
 */
export function PortfolioView(props: {
  initial: PortfolioResponse;
  history: readonly EquitySnapshot[] | null;
  pollMs: number;
  /** The open-orders card beside the positions (it has its own data and Cancel action). */
  openOrders?: ReactNode;
  /** First-run cards, shown under the money (never above it). */
  intro?: ReactNode;
  marketNames: Readonly<Record<string, string>>;
}) {
  const router = useRouter();
  const [data, setData] = useState<PortfolioResponse>(props.initial);
  const [refreshError, setRefreshError] = useState<FailureMessage | null>(null);
  const inflight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function refresh(): Promise<void> {
      if (inflight.current) return;
      inflight.current = true;
      const r = await clientGet('/v1/portfolio', PortfolioResponse);
      inflight.current = false;
      if (cancelled) return;
      if (r.ok) {
        setData(r.data);
        setRefreshError(null);
      } else if (r.kind === 'unauthenticated') {
        router.replace('/login?reason=expired');
        router.refresh();
      } else {
        setRefreshError(describeFailure(r, 'load'));
      }
    }
    const start = (): void => {
      timer ??= setInterval(() => void refresh(), props.pollMs);
    };
    const stop = (): void => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
    };
    const onVisibility = (): void => {
      if (document.hidden) stop();
      else {
        void refresh(); // catch up at once when the tab comes back
        start();
      }
    };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [props.pollMs, router]);

  const p = data;
  const open = p.positions.length;
  return (
    <section
      aria-labelledby="portfolio-title"
      data-testid="portfolio"
      data-generated-at={p.generatedAt}
      className="pf-wide flex flex-col gap-4 py-4 md:py-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="portfolio-title" className="text-[18px] font-semibold text-text-0">
            Portfolio
          </h1>
          <p className="text-[12px] text-text-3" data-testid="updated-at">
            Updated <span className="num">{formatUtc(p.generatedAt)}</span>
            {p.asOf === null ? null : (
              <>
                {' '}
                · oldest price <span className="num">{formatUtc(p.asOf)}</span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/instruments/BTC-USD" className="btn btn-primary btn-sm">
            New order
          </Link>
          <Link href="/instruments/AAPL" className="btn btn-ghost btn-sm">
            Stocks
          </Link>
          <Link href="/activity" className="btn btn-ghost btn-sm">
            History
          </Link>
        </div>
      </div>

      {refreshError === null ? null : (
        <div data-testid="refresh-error">
          <Alert kind="error" support={refreshError.support}>
            Could not refresh. {refreshError.message} The figures below are from{' '}
            <span className="num">{formatUtc(p.generatedAt)}</span>.
          </Alert>
        </div>
      )}

      {p.incomplete ? (
        <div data-testid="incomplete-notice">
          <Alert kind="info" testId="incomplete-alert">
            <strong>Incomplete valuation.</strong> {String(p.unvaluedCount)} position
            {p.unvaluedCount === 1 ? ' has' : 's have'} no usable price and{' '}
            {p.unvaluedCount === 1 ? 'is' : 'are'} not included in equity, unrealised P&amp;L or
            total return.
          </Alert>
        </div>
      ) : null}

      <AccountHero p={p} />
      <EquityPanel p={p} history={props.history} />
      {props.intro}
      <PfPanel n={6} id="positions" title="Positions" meta={`${String(open)} open`}>
        {open === 0 ? (
          <div className="p-3">
            <EmptyState title="No positions yet">
              You hold only cash, so your equity equals your cash. Pick a symbol from the watchlist
              to place your first trade (<Link href="/instruments/AAPL">open the terminal</Link>).
              Positions appear here after your first order fills.
            </EmptyState>
          </div>
        ) : (
          <PositionsTable positions={p.positions} cash={p.cash} exactCash={p.exact.cash} />
        )}
        <p
          className="border-t border-line px-2 py-1 text-[length:var(--fs-label)] text-text-2"
          data-testid="marks-as-of"
        >
          {p.asOf === null ? (
            'No prices were used for this valuation.'
          ) : (
            <>
              Oldest price used: <span className="num">{formatUtc(p.asOf)}</span>. Positions are
              valued at the bid.
            </>
          )}
        </p>
      </PfPanel>
      <StatsStrip p={p} />

      <div className="pf-grid">
        <div className="pf-top">
          <AllocationPanel p={p} />
          <PerformancePanel p={p} />
        </div>
        <div className="pf-mid">
          <div className="term-col">
            <LotsPanel p={p} />
            <MarketList pollMs={props.pollMs} names={props.marketNames} />
          </div>
          <div className="term-col">
            <ContributionPanel p={p} />
            {props.openOrders}
            <details className="pn px-2 py-1" data-testid="exact-amounts">
              <summary className="cursor-pointer py-1 font-semibold text-accent">
                Exact amounts
              </summary>
              <p
                className="mt-1 text-[length:var(--fs-label)] text-text-2"
                data-testid="equity-identity"
              >
                Equity = cash + reserved + positions value. Cash + reserved + cost basis + fees −
                realised P&amp;L always equals your starting capital.
              </p>
              <dl className="num my-1 grid grid-cols-[auto_1fr] gap-x-4">
                {(
                  [
                    ['Equity', p.exact.equity],
                    ['Cash', p.exact.cash],
                    ['Reserved', p.exact.reservedUsd],
                    ['Positions value', p.exact.positionsValue],
                    ['Cost basis', p.exact.costBasis],
                    ['Unrealised P&L', p.exact.unrealisedPnl],
                    ['Realised P&L', p.exact.realisedPnl],
                    ['Fees', p.exact.fees],
                    ['Total return', p.exact.totalReturn],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-text-2">{k}</dt>
                    <dd className="text-right text-text-1">{v ?? DASH}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>
        </div>
      </div>
      <p className="text-[length:var(--fs-label)] text-text-2" data-testid="virtual-note">
        Virtual money. Starting balance{' '}
        <span className="num">${formatMoney(p.initialCapital)}</span>. Prices are simulated.
      </p>
    </section>
  );
}

function PositionCards({ positions }: { positions: readonly PortfolioPosition[] }) {
  return (
    <ul
      role="list"
      aria-label="Holdings, valued at the bid price"
      data-testid="positions-table"
      className="space-y-2 px-3"
    >
      {positions.map((pos) => {
        const unavailable = pos.valuation === 'UNAVAILABLE';
        return (
          <li
            key={pos.symbol}
            data-testid={`position-row-${pos.symbol}`}
            data-valuation={pos.valuation}
            className={`well p-3 text-[13px] ${unavailable ? 'border-l-2 !border-l-down' : ''}`}
          >
            <p className="flex items-center gap-2 font-semibold text-text-0">{pos.symbol}</p>
            {unavailable ? (
              <p className="text-[11px] font-medium text-down" data-testid="unavailable-flag">
                <span aria-hidden="true">✕ </span>No price: excluded from totals
              </p>
            ) : null}
            <dl className="mt-1 space-y-1 text-[12px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Qty</dt>
                <dd className="num text-right">
                  {formatQty(pos.qty)}
                  {isZeroDecimal(pos.qtyReserved) ? null : (
                    <span className="block text-[11px] text-text-2" data-testid="qty-reserved">
                      {formatQty(pos.qtyReserved)} reserved
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Avg cost</dt>
                <dd className="num text-right" title={`Cost basis ${pos.exact.costBasis}`}>
                  {formatPrice(pos.avgCost)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Mark</dt>
                <dd className="num text-right" data-testid="mark">
                  {pos.mark === null ? (
                    <>
                      {DASH}
                      <span className="sr-only">no price</span>
                    </>
                  ) : (
                    <>
                      {formatPrice(pos.mark)}{' '}
                      <span className="text-[11px] text-text-2" data-testid="mark-basis">
                        {pos.markBasis}
                      </span>
                    </>
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Market value</dt>
                <dd className="text-right" data-testid="market-value">
                  <Money value={pos.marketValue} exact={pos.exact.marketValue} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Unrealised P&amp;L</dt>
                <dd className="text-right">
                  <PnlCell
                    value={pos.unrealisedPnl}
                    exact={pos.exact.unrealisedPnl}
                    testId="unrealised"
                  />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Price status</dt>
                <dd className="text-right">
                  <FreshnessBadge
                    state={pos.quote.freshness}
                    source={pos.quote.source}
                    asOf={pos.quote.asOf}
                  />
                  <span className="num mt-0.5 block text-[11px] text-text-2" data-testid="as-of">
                    {pos.quote.asOf === null ? 'No quote' : formatUtcShort(pos.quote.asOf)}
                  </span>
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function PositionsTable({
  positions,
  cash,
  exactCash,
}: {
  positions: readonly PortfolioPosition[];
  cash: string;
  exactCash: string;
}) {
  const isPhone = useIsPhone() === true;
  if (isPhone) return <PositionCards positions={positions} />;
  return (
    <div
      className="relative overflow-x-auto"
      role="region"
      aria-label="Holdings table"
      tabIndex={0}
    >
      <table className="grid-table pf-holdings" data-testid="positions-table">
        <caption className="sr-only">Your positions, valued at the bid price</caption>
        <thead>
          <tr>
            <th scope="col">Asset</th>
            <th scope="col" className="r">
              Qty
            </th>
            <th scope="col" className="r">
              Value
            </th>
            <th scope="col" className="r">
              P&amp;L
            </th>
          </tr>
        </thead>
        <tbody>
          {positions.map((pos) => {
            const unavailable = pos.valuation === 'UNAVAILABLE';
            return (
              <tr
                key={pos.symbol}
                data-testid={`position-row-${pos.symbol}`}
                data-valuation={pos.valuation}
                className={unavailable ? 'border-l-2 border-l-down' : ''}
              >
                <th scope="row" className="font-semibold text-text-0">
                  <span className="text-[15px]">{pos.symbol}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 font-normal">
                    <FreshnessBadge
                      state={pos.quote.freshness}
                      source={pos.quote.source}
                      asOf={pos.quote.asOf}
                    />
                    <span className="num text-[11px] text-text-2" data-testid="as-of">
                      {pos.quote.asOf === null ? 'No quote' : formatUtcShort(pos.quote.asOf)}
                    </span>
                  </span>
                  {unavailable ? (
                    <div
                      className="text-[11px] font-medium text-down"
                      data-testid="unavailable-flag"
                    >
                      <span aria-hidden="true">✕ </span>No price: excluded from totals
                    </div>
                  ) : null}
                </th>
                <td className="r num">
                  <span className="text-[15px]" data-testid="qty">
                    {formatQty(pos.qty)}
                  </span>
                  {isZeroDecimal(pos.qtyReserved) ? null : (
                    <span className="block text-[11px] text-text-2" data-testid="qty-reserved">
                      {formatQty(pos.qtyReserved)} reserved
                    </span>
                  )}
                  <span
                    className="block text-[11px] text-text-2"
                    title={`Cost basis ${pos.exact.costBasis}`}
                  >
                    avg <span data-testid="avg-cost">{formatPrice(pos.avgCost)}</span>
                  </span>
                </td>
                <td className="r num">
                  <span className="text-[15px]" data-testid="market-value">
                    <Money value={pos.marketValue} exact={pos.exact.marketValue} />
                  </span>
                  <span
                    className="block whitespace-nowrap text-[11px] text-text-2"
                    data-testid="mark"
                  >
                    {pos.mark === null ? (
                      <>
                        {DASH}
                        <span className="sr-only">no price</span>
                      </>
                    ) : (
                      <>
                        {formatPrice(pos.mark)}{' '}
                        <span data-testid="mark-basis">{pos.markBasis}</span>
                      </>
                    )}
                  </span>
                </td>
                <td className="r whitespace-nowrap text-[15px] font-semibold">
                  <PnlCell
                    value={pos.unrealisedPnl}
                    exact={pos.exact.unrealisedPnl}
                    testId="unrealised"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="font-semibold text-text-0">
              Cash
            </th>
            <td />
            <td className="r num text-[15px]">
              <Money value={cash} exact={exactCash} />
            </td>
            <td className="r num text-text-3">{DASH}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
