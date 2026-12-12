'use client';

// The terminal's positions and orders (M9a T4, M13 panels 6 and 7). Positions come from the terminal's ONE portfolio
// poll with the server's totals and percentages (D-128); the orders tabs are the existing OrdersList (open orders with
// Cancel, history), so the idempotent cancel flow is exactly the one tested since M8b-1.
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useIsPhone } from '../lib/use-is-phone';
import { ListOrdersResponse } from '@vantage/contracts';
import type { PortfolioPosition, PortfolioResponse } from '@vantage/contracts';
import { clientGet } from '../lib/client-api';
import {
  DASH,
  formatMoney,
  formatPrice,
  formatQty,
  formatSigned,
  isZeroDecimal,
} from '../lib/money';
import { OrdersList } from './orders-list';
import { PnlCell } from './money';
import { usePortfolio } from './terminal-chrome';
import { Alert, secondaryButtonClass } from './ui';

function PositionsTable({
  positions,
  current,
  onOpen,
  totals,
}: {
  totals: PortfolioResponse;
  positions: readonly PortfolioPosition[];
  current: string;
  onOpen: (symbol: string) => void;
}) {
  const isPhone = useIsPhone() === true;
  if (positions.length === 0)
    return (
      <p className="px-2 py-2 text-text-2">
        <span className="text-text-0">No open positions.</span> Positions you hold appear here with
        their market value and unrealised P&amp;L.
      </p>
    );
  if (isPhone) {
    return (
      <ul
        role="list"
        aria-label="Positions"
        data-testid="bottom-positions-table"
        className="space-y-2"
      >
        {positions.map((p) => (
          <li
            key={p.symbol}
            data-testid="bottom-position-row"
            data-symbol={p.symbol}
            aria-current={p.symbol === current ? 'true' : undefined}
            className={`rounded-md border border-line p-3 text-[length:var(--fs-body)] ${p.symbol === current ? 'bg-bg-3' : 'bg-bg-1'}`}
          >
            <button
              type="button"
              data-testid="bottom-position-open"
              aria-label={`Open ${p.symbol}`}
              onClick={() => onOpen(p.symbol)}
              className="min-h-11 w-full rounded-sm text-left font-semibold text-text-0"
            >
              {p.symbol}
              {p.valuation === 'UNAVAILABLE' ? (
                <span className="ml-2 text-[length:var(--fs-label)] font-normal text-stale">
                  no usable price
                </span>
              ) : null}
            </button>
            <dl className="mt-1 space-y-1 text-[length:var(--fs-body)]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Qty</dt>
                <dd className="num text-right">
                  {formatQty(p.qty)}
                  {isZeroDecimal(p.qtyReserved) ? null : (
                    <span className="block text-[length:var(--fs-label)] text-text-2">
                      {formatQty(p.qtyReserved)} reserved
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Avg cost</dt>
                <dd className="num text-right">{formatPrice(p.avgCost)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Market value</dt>
                <dd className="num text-right">
                  {p.marketValue === null ? DASH : formatMoney(p.marketValue)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-text-2">Unrealised P&amp;L</dt>
                <dd className="text-right">
                  <PnlCell value={p.unrealisedPnl} />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <table data-stack className="grid-table" data-testid="bottom-positions-table">
      <caption className="sr-only">Your open positions. Select a symbol to open it.</caption>
      <thead>
        <tr>
          <th scope="col">Sym</th>
          <th scope="col" className="r">
            Qty
          </th>
          <th scope="col" className="r">
            Avg cost
          </th>
          <th scope="col" className="r">
            Mark (bid)
          </th>
          <th scope="col" className="r">
            Mkt value
          </th>
          <th scope="col" className="r">
            Unreal. P&amp;L
          </th>
          <th scope="col" className="r">
            %
          </th>
        </tr>
      </thead>
      <tbody>
        {positions.map((p) => (
          <tr
            key={p.symbol}
            data-testid="bottom-position-row"
            data-symbol={p.symbol}
            aria-current={p.symbol === current ? 'true' : undefined}
          >
            <th scope="row">
              <button
                type="button"
                data-testid="bottom-position-open"
                aria-label={`Open ${p.symbol}`}
                onClick={() => onOpen(p.symbol)}
                className="min-h-6 text-left text-accent underline-offset-2 hover:underline"
              >
                {p.symbol}
              </button>
              {p.valuation === 'UNAVAILABLE' ? (
                <span className="ml-2 text-[length:var(--fs-label)] text-stale">
                  no usable price
                </span>
              ) : null}
            </th>
            <td className="r">
              {formatQty(p.qty)}
              {isZeroDecimal(p.qtyReserved) ? null : (
                <span className="block text-[length:var(--fs-label)] text-text-2">
                  {formatQty(p.qtyReserved)} reserved
                </span>
              )}
            </td>
            <td className="r">{formatPrice(p.avgCost)}</td>
            <td className="r text-text-0">{p.mark === null ? DASH : formatPrice(p.mark)}</td>
            <td className="r">{p.marketValue === null ? DASH : formatMoney(p.marketValue)}</td>
            <td className="r">
              <PnlCell value={p.unrealisedPnl} />
            </td>
            <td className="r">
              {p.unrealisedPct === null || p.unrealisedPct === undefined
                ? DASH
                : `${formatSigned(p.unrealisedPct)}%`}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr data-testid="positions-total">
          <th scope="row">Total</th>
          <td />
          <td />
          <td />
          <td className="r text-text-0">{formatMoney(totals.positionsValue)}</td>
          <td className="r">
            <PnlCell value={totals.unrealisedPnl} />
          </td>
          <td className="r">
            {totals.unrealisedPct === null || totals.unrealisedPct === undefined
              ? DASH
              : `${formatSigned(totals.unrealisedPct)}%`}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/** The two order lists need a first answer; this loads it once (with a retry) and then hands over to the OrdersList. */
function OrdersTabs({
  view,
  onOpenCount,
  pollMs,
  refreshSignal,
  onCancelled,
}: {
  onCancelled: (() => void) | undefined;
  view: 'open' | 'history';
  onOpenCount: (n: number) => void;
  pollMs: number;
  refreshSignal: number;
}) {
  const [data, setData] = useState<
    { all: ListOrdersResponse; open: ListOrdersResponse } | 'error' | null
  >(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    void Promise.all([
      clientGet('/v1/orders?limit=50', ListOrdersResponse, controller.signal),
      clientGet('/v1/orders?status=open&limit=100', ListOrdersResponse, controller.signal),
    ]).then(([a, o]) => {
      if (controller.signal.aborted) return;
      setData(a.ok && o.ok ? { all: a.data, open: o.data } : 'error');
    });
    return () => controller.abort();
  }, [attempt]);
  if (data === null)
    return (
      <div aria-hidden="true" className="h-[120px] skeleton" data-testid="bottom-orders-skeleton" />
    );
  if (data === 'error')
    return (
      <div data-testid="bottom-orders-error" className="flex flex-col items-start gap-2">
        <Alert kind="info">Your orders could not be loaded.</Alert>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() => setAttempt((n) => n + 1)}
        >
          Try again
        </button>
      </div>
    );
  return (
    <OrdersList
      initial={data.all}
      open={data.open}
      view={view}
      onOpenCount={onOpenCount}
      pollMs={pollMs}
      refreshSignal={refreshSignal}
      {...(onCancelled === undefined ? {} : { onCancelled })}
    />
  );
}

/** Panel 6: the positions of the account with their totals. */
export function PositionsBody({ current }: { current: string }) {
  const router = useRouter();
  const portfolio = usePortfolio();
  return (
    <div
      className="pn-body"
      role="region"
      aria-label="Positions table"
      tabIndex={0}
      data-testid="bottom-panel-positions"
    >
      {portfolio.data === null ? (
        <p className="px-2 py-2 text-text-2" data-testid="bottom-positions-unavailable">
          Your positions are not available right now.
        </p>
      ) : (
        <PositionsTable
          positions={portfolio.data.positions}
          totals={portfolio.data}
          current={current}
          onOpen={(s) => router.push(`/instruments/${encodeURIComponent(s)}`)}
        />
      )}
      {portfolio.failed ? (
        <p
          className="px-2 py-1 text-[length:var(--fs-label)] text-stale"
          data-testid="bottom-positions-stale"
        >
          Could not refresh your positions; showing the last values.
        </p>
      ) : null}
    </div>
  );
}

/** The title of panel 6 with the number of open positions. */
export function PositionsTitle() {
  const portfolio = usePortfolio();
  return (
    <span data-testid="bottom-tab-positions">
      {portfolio.data === null
        ? 'Positions'
        : `Positions (${String(portfolio.data.positions.length)})`}
    </span>
  );
}

const ORDER_TABS = ['open', 'history'] as const;
type OrderTab = (typeof ORDER_TABS)[number];

/** Panel 7: open orders or history (one poller serves both), then whatever the page adds below. */
export function OrdersBody({
  ordersPollMs,
  refreshSignal,
  onCancelled,
  onCount,
  children,
}: {
  onCancelled?: () => void;
  /** Told the number of open orders (the panel header shows it). */
  onCount?: (n: number) => void;
  ordersPollMs: number;
  /** Bumped when an order was placed: the orders lists refresh at once. */
  refreshSignal: number;
  children?: React.ReactNode;
}) {
  const uid = useId();
  const [tab, setTab] = useState<OrderTab>('open');
  const [openCount, setOpenCount] = useState<number | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onOpenCount = useCallback(
    (n: number) => {
      setOpenCount(n);
      onCount?.(n);
    },
    [onCount],
  );
  const labels: Record<OrderTab, string> = {
    open: openCount === null ? 'Open orders' : `Open orders (${String(openCount)})`,
    history: 'History',
  };
  function onKey(e: React.KeyboardEvent, index: number): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const to = index === 0 ? 1 : 0;
    setTab(ORDER_TABS[to] as OrderTab);
    tabRefs.current[to]?.focus();
  }
  return (
    <>
      <div role="tablist" aria-label="Orders" className="flex flex-none border-b border-line-soft">
        {ORDER_TABS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${uid}-${t}`}
            data-testid={`bottom-tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`${uid}-panel`}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            onKeyDown={(e) => onKey(e, i)}
            className="term-tool"
          >
            {labels[t]}
          </button>
        ))}
      </div>
      <div className="pn-body px-2 py-1" role="region" aria-label="Orders list" tabIndex={0}>
        <div
          role="tabpanel"
          id={`${uid}-panel`}
          aria-labelledby={`${uid}-${tab}`}
          data-testid={tab === 'history' ? 'bottom-panel-history' : 'bottom-panel-open'}
        >
          <OrdersTabs
            view={tab}
            onOpenCount={onOpenCount}
            pollMs={ordersPollMs}
            refreshSignal={refreshSignal}
            onCancelled={onCancelled}
          />
        </div>
        {children}
      </div>
    </>
  );
}
