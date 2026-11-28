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
import { Avatar } from './avatar';
import { EquityLine } from './equity-line';
import { FreshnessBadge } from './freshness-badge';
import { Money, PnlCell } from './money';
import { Alert, EmptyState, Stat } from './ui';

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
      className="flex flex-col gap-4"
    >
      <h1 id="portfolio-title" className="sr-only">
        Portfolio
      </h1>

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

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="card flex min-w-0 flex-col p-5 md:px-6">
          <div data-testid="metric-equity">
            <div className="lbl">Total equity</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              <span className="text-[36px] font-semibold leading-[44px] tracking-[-0.03em] text-text-0 md:text-[44px] md:leading-[52px]">
                $<Money value={p.equity} exact={p.exact.equity} />
              </span>
              <span className="flex items-baseline gap-2" data-testid="metric-total-return">
                {p.totalReturn === null ? (
                  <span data-testid="total-return-unavailable" className="pill num">
                    {DASH}
                    <span className="sr-only">not available</span>
                  </span>
                ) : (
                  <PnlCell value={p.totalReturn} exact={p.exact.totalReturn} pill />
                )}
                <span className="text-[12px] text-text-3">total return</span>
              </span>
            </div>
            {p.incomplete ? (
              <p className="text-[12px] text-stale">Excludes positions without a price</p>
            ) : null}
            {p.totalReturn === null ? (
              <p className="text-[12px] text-text-3">
                Total return is not available while some positions have no price.
              </p>
            ) : null}
          </div>
          <div className="mt-3 min-w-0 flex-1">
            {props.history === null ? (
              <p className="text-[13px] text-text-2" data-testid="history-error">
                The equity history is not available right now.
              </p>
            ) : (
              <EquityLine snapshots={props.history} />
            )}
          </div>
          <p className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[11px] text-text-3">
            <span>
              Starting balance <span className="num">${formatMoney(p.initialCapital)}</span> ·
              equity curve from simulated prices
            </span>
            <span data-testid="updated-at">
              Updated <span className="num">{formatUtc(p.generatedAt)}</span>
            </span>
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
          <div className="card flex flex-col justify-center px-5 py-4">
            <Stat
              size="lg"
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
            </Stat>
          </div>
          <div className="card flex flex-col justify-center px-5 py-4">
            <Stat
              size="lg"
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
            </Stat>
          </div>
          <div className="card flex flex-col justify-center px-5 py-4">
            <Stat
              size="lg"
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
              <span className="[&_span[aria-hidden]]:text-[13px] [&_span[aria-hidden]]:align-[3px]">
                <PnlCell value={p.unrealisedPnl} exact={p.exact.unrealisedPnl} />
              </span>
            </Stat>
          </div>
        </div>
      </div>

      <div
        className={`grid gap-4 ${props.openOrders === undefined ? '' : 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'}`}
      >
        <div className="card min-w-0 self-start pb-3">
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
            <h2 className="text-[15px] font-semibold text-text-0">Positions</h2>
            <span className="pill pill-neutral num">{String(open)} open</span>
          </div>
          {open === 0 ? (
            <div className="px-5 pb-2">
              <EmptyState title="No positions yet">
                You hold only cash, so your equity equals your cash. Pick a symbol from the
                watchlist to place your first trade (
                <Link href="/instruments/AAPL">open the terminal</Link>). Positions appear here
                after your first order fills.
              </EmptyState>
            </div>
          ) : (
            <PositionsTable positions={p.positions} />
          )}
          <p className="px-5 pt-3 text-[12px] text-text-3" data-testid="marks-as-of">
            {p.asOf === null ? (
              'No prices were used for this valuation.'
            ) : (
              <>
                Oldest price used: <span className="num">{formatUtc(p.asOf)}</span>. Positions are
                valued at the bid.
              </>
            )}
          </p>
        </div>
        {props.openOrders}
      </div>

      <details className="card px-5 py-3" data-testid="exact-amounts">
        <summary className="cursor-pointer py-1 text-[13px] font-semibold text-accent-hi">
          Exact amounts
        </summary>
        <p className="mt-2 text-[12px] text-text-3" data-testid="equity-identity">
          Equity = cash + reserved + positions value. Cash + reserved + cost basis + fees − realised
          P&amp;L always equals your starting capital.
        </p>
        <dl className="num mt-2 grid max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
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
            <p className="flex items-center gap-2 font-semibold text-text-0">
              <Avatar symbol={pos.symbol} size="sm" />
              {pos.symbol}
            </p>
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

function PositionsTable({ positions }: { positions: readonly PortfolioPosition[] }) {
  const isPhone = useIsPhone() === true;
  if (isPhone) return <PositionCards positions={positions} />;
  return (
    <div
      className="relative overflow-x-auto"
      role="region"
      aria-label="Holdings table"
      tabIndex={0}
    >
      <table className="table table-tight min-w-[680px]" data-testid="positions-table">
        <caption className="sr-only">Your positions, valued at the bid price</caption>
        <thead>
          <tr>
            <th scope="col">Asset</th>
            <th scope="col">Qty</th>
            <th scope="col">Avg cost</th>
            <th scope="col">Mark</th>
            <th scope="col">Market value</th>
            <th scope="col">Unrealised P&amp;L</th>
            <th scope="col" className="!text-left">
              Price status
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
                <th scope="row" className="whitespace-nowrap font-semibold text-text-0">
                  <span className="mr-2.5 align-middle">
                    <Avatar symbol={pos.symbol} size="sm" />
                  </span>
                  {pos.symbol}
                  {unavailable ? (
                    <div
                      className="text-[11px] font-medium text-down"
                      data-testid="unavailable-flag"
                    >
                      <span aria-hidden="true">✕ </span>No price: excluded from totals
                    </div>
                  ) : null}
                </th>
                <td className="num">
                  {formatQty(pos.qty)}
                  {isZeroDecimal(pos.qtyReserved) ? null : (
                    <div className="text-[11px] text-text-2" data-testid="qty-reserved">
                      {formatQty(pos.qtyReserved)} reserved
                    </div>
                  )}
                </td>
                <td className="num">
                  <span title={`Cost basis ${pos.exact.costBasis}`}>
                    {formatPrice(pos.avgCost)}
                  </span>
                </td>
                <td className="num whitespace-nowrap" data-testid="mark">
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
                </td>
                <td data-testid="market-value">
                  <Money value={pos.marketValue} exact={pos.exact.marketValue} />
                </td>
                <td className="whitespace-nowrap">
                  <PnlCell
                    value={pos.unrealisedPnl}
                    exact={pos.exact.unrealisedPnl}
                    testId="unrealised"
                    pill
                  />
                </td>
                <td className="al whitespace-nowrap">
                  <FreshnessBadge
                    state={pos.quote.freshness}
                    source={pos.quote.source}
                    asOf={pos.quote.asOf}
                  />
                  <div className="num mt-0.5 text-[11px] text-text-2" data-testid="as-of">
                    {pos.quote.asOf === null ? 'No quote' : formatUtcShort(pos.quote.asOf)}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
