'use client';

// The simulated order book (M8b-2, D-98 to D-102). INFORMATIONAL: its best bid and ask are the quote's own, the levels beyond are
// synthetic, and fills use the simulated execution model, not this book. Every number is a string from the API; this component
// does no arithmetic (the spread, mid, depth-bar percentages and the order placement are computed by the server).
import { DEPTH_NOTE } from '@vantage/contracts';
import { useEffect, useRef } from 'react';
import type { DepthResponse, MyDepthOrder } from '@vantage/contracts';
import { bookRows, outsideBook, unavailableMessage } from '../lib/depth';
import type { BookRow } from '../lib/depth';
import { formatMoney, formatPrice, formatQty } from '../lib/money';
import type { DepthState } from '../lib/use-depth-poll';
import { Alert } from './ui';

const CELL = 'px-2 py-0';

function Row({
  row,
  tone,
  canPick,
  onPick,
  hintId,
}: {
  row: BookRow;
  tone: 'ask' | 'bid';
  canPick: boolean;
  onPick: (price: string) => void;
  hintId: string;
}) {
  const colour = tone === 'ask' ? 'text-down' : 'text-up';
  return (
    <tr
      data-testid={`depth-${tone}-row`}
      data-level={row.level}
      data-mine={row.mine.length > 0 ? 'true' : 'false'}
      className="relative"
    >
      <th scope="row" className={`${CELL} text-left font-normal`}>
        <span
          aria-hidden="true"
          data-testid="depth-bar"
          className={`pointer-events-none absolute inset-y-px right-0 rounded-l-[3px] ${tone === 'ask' ? 'bg-depth-ask' : 'bg-depth-bid'}`}
          style={{ width: `${String(row.cumPct)}%` }}
        />
        <button
          type="button"
          data-testid="depth-price"
          aria-disabled={canPick ? undefined : true}
          aria-describedby={canPick ? undefined : hintId}
          aria-label={`${tone === 'ask' ? 'Ask' : 'Bid'} level ${String(row.level)}, price ${formatPrice(row.price)}${canPick ? ': use as limit price' : ''}`}
          onClick={() => {
            if (canPick) onPick(row.price);
          }}
          className={`num relative min-h-6 text-left font-medium underline-offset-2 hover:underline ${colour} ${canPick ? '' : 'cursor-not-allowed'}`}
        >
          {formatPrice(row.price)}
        </button>
      </th>
      <td className={`${CELL} num relative text-right text-text-1`} data-testid="depth-size">
        {formatQty(row.size)}
      </td>
      <td className="relative whitespace-nowrap p-0 text-[length:var(--fs-label)]">
        {row.mine.map((o) => (
          <span
            key={o.orderId}
            data-testid="depth-your-order"
            className="mr-3 font-medium text-accent-text"
          >
            <span aria-hidden="true">◆ </span>Your order · {o.side === 'BUY' ? 'buy' : 'sell'}{' '}
            <span className="num">{formatQty(o.qty)}</span>
          </span>
        ))}
      </td>
    </tr>
  );
}

function Outside({ orders }: { orders: readonly MyDepthOrder[] }) {
  if (orders.length === 0) return null;
  return (
    <div data-testid="depth-outside" className="mt-2 px-4 text-[length:var(--fs-body)] text-text-1">
      <p className="font-medium text-text-0">Your orders outside the visible book</p>
      <ul className="mt-0.5">
        {orders.map((o) => (
          <li key={o.orderId} data-testid="depth-outside-order" className="num">
            {o.side === 'BUY' ? 'Buy' : 'Sell'} {formatQty(o.qty)} at {formatPrice(o.price)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Book({
  depth,
  mine,
  symbol,
  canPick,
  onPick,
}: {
  depth: DepthResponse;
  mine: readonly MyDepthOrder[];
  symbol: string;
  canPick: boolean;
  onPick: (price: string) => void;
}) {
  const levels = depth.levels;
  if (levels === null) return null;
  // asks on top with the LOWEST ask nearest the spread, so they are shown in reverse; bids below, best first
  const asks = bookRows(levels.asks, 'SELL', mine).reverse();
  const bids = bookRows(levels.bids, 'BUY', mine);
  const hintId = 'depth-pick-hint';
  // the panel is shorter than the ladder: open it with the spread in the middle (once; the user's scrolling then wins)
  const spreadRow = useRef<HTMLTableRowElement | null>(null);
  useEffect(() => {
    const row = spreadRow.current;
    const box = row?.closest<HTMLElement>('.pn-body');
    if (row === null || box === null || box === undefined) return;
    box.scrollTop = row.offsetTop - box.clientHeight / 2;
  }, []);
  return (
    <>
      <table className="relative w-full text-[length:var(--fs-body)]" data-testid="depth-table">
        <caption className="sr-only">Simulated order book for {symbol}</caption>
        <thead>
          <tr className="text-[length:var(--fs-label)] text-text-3">
            <th scope="col" className={`${CELL} text-left font-normal`}>
              Price (USD)
            </th>
            <th scope="col" className={`${CELL} text-right font-normal`}>
              Size
            </th>
            <th scope="col" className="w-0 p-0 font-normal">
              <span className="sr-only">Yours</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {asks.map((r) => (
            <Row
              key={`a${String(r.level)}`}
              row={r}
              tone="ask"
              canPick={canPick}
              onPick={onPick}
              hintId={hintId}
            />
          ))}
          <tr
            ref={spreadRow}
            className="border-y border-line bg-panel-head"
            data-testid="depth-spread-row"
          >
            <td colSpan={3} className="px-2 py-0.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="num font-semibold text-accent" data-testid="depth-mid">
                  {formatMoney(depth.mid)}
                </span>
                <span className="num text-[length:var(--fs-label)] text-text-3">
                  mid · informational · Spread{' '}
                  <span data-testid="depth-spread">{formatMoney(depth.spread)}</span>
                  {depth.spreadPct === null || depth.spreadPct === undefined ? null : (
                    <span data-testid="depth-spread-pct"> ({depth.spreadPct}%)</span>
                  )}
                </span>
              </span>
            </td>
          </tr>
          {bids.map((r) => (
            <Row
              key={`b${String(r.level)}`}
              row={r}
              tone="bid"
              canPick={canPick}
              onPick={onPick}
              hintId={hintId}
            />
          ))}
        </tbody>
      </table>
      <p
        id={hintId}
        data-testid="depth-pick-hint"
        className="px-2 py-1 text-[length:var(--fs-label)] text-text-2"
      >
        {canPick
          ? 'Select a price to copy it into the limit price.'
          : 'Switch the order ticket to Limit to copy a price from the book.'}
      </p>
      <Outside orders={outsideBook(mine)} />
    </>
  );
}

/**
 * The book panel. The honesty sentence is always visible text next to the book (also while loading, on error and when there
 * is no book); the "Simulated market data" banner of the layout stays. Without levels (stale, closed, unavailable, error) no
 * level is rendered at all.
 */
export function DepthBook({
  symbol,
  state,
  canPick,
  onPick,
  onShowMore,
}: {
  symbol: string;
  state: DepthState;
  canPick: boolean;
  onPick: (price: string) => void;
  /** The phone shows 8 levels at first: this asks for more (absent when there is nothing more to show). */
  onShowMore?: (() => void) | undefined;
}) {
  return (
    <div data-testid="depth-panel" className="flex min-h-0 flex-1 flex-col">
      <p
        data-testid="depth-honesty"
        className="flex-none px-2 py-0.5 text-[length:var(--fs-label)] leading-[1.3] text-text-2"
      >
        {DEPTH_NOTE}
      </p>
      {state.kind === 'loading' ? (
        <p
          role="status"
          data-testid="depth-loading"
          className="px-4 text-[length:var(--fs-body)] text-text-2 md:min-h-[580px]"
        >
          Loading depth…
        </p>
      ) : state.kind === 'error' ? (
        <div data-testid="depth-error" className="px-4">
          <Alert kind="info">Depth is not available right now. It will retry shortly.</Alert>
        </div>
      ) : state.depth.levels === null ? (
        <p
          role="status"
          data-testid="depth-unavailable"
          className="px-4 text-[length:var(--fs-body)] text-text-1"
        >
          {unavailableMessage(state.depth.freshness)}
        </p>
      ) : (
        <div
          data-testid="depth-ready"
          className="pn-body overflow-x-hidden"
          role="region"
          aria-label="Order book levels"
          tabIndex={0}
        >
          <Book
            depth={state.depth}
            mine={state.mine === null ? [] : state.mine.orders}
            symbol={symbol}
            canPick={canPick}
            onPick={onPick}
          />
          {onShowMore === undefined ? null : (
            <button
              type="button"
              data-testid="depth-show-more"
              onClick={onShowMore}
              className="btn btn-ghost mx-4 mt-2 !flex w-[calc(100%-2rem)]"
            >
              Show more levels
            </button>
          )}
        </div>
      )}
    </div>
  );
}
