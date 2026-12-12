'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ListOrdersResponse, OrderResponse } from '@vantage/contracts';
import { clientGet, clientRequest } from '../lib/client-api';
import { describeFailure } from '../lib/errors';
import { formatUtc, formatUtcShort } from '../lib/format';
import { formatMoney, formatPrice, formatQty } from '../lib/money';
import { heldLabel, releasedSentence, STATUS_CHIPS, typeLabel } from '../lib/orders-view';
import { rejectMessage } from '../lib/reject-copy';
import { loginUrlFor } from '../lib/return-to';
import { isRetryable } from '../lib/ticket';
import { useIsPhone } from '../lib/use-is-phone';
import { usePagedList } from '../lib/use-paged-list';
import type { Page } from '../lib/use-paged-list';
import { Alert, EmptyState, secondaryButtonClass } from './ui';

const pick = (r: ListOrdersResponse): Page<OrderResponse> => ({
  items: r.orders,
  nextCursor: r.nextCursor,
});

/** A label and a value on one line inside a phone card (a definition list row). */
function CardRow({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-text-2">{label}</dt>
      <dd className="num text-right text-text-1" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function StatusChip({ status }: { status: OrderResponse['status'] }) {
  const c = STATUS_CHIPS[status];
  return (
    <span className={c.tone} data-testid="status-chip" data-status={status}>
      <span aria-hidden="true">{c.glyph} </span>
      {c.label}
    </span>
  );
}

/**
 * Orders: the open (resting) limit orders with a Cancel button each, then the history, newest first, with "Load more".
 * Cancel sends one Idempotency-Key per attempt and reuses it for a retry after a network error, so a double click or a retry
 * can never cancel twice; the answer says what was released. A reject is shown as a plain sentence. No arithmetic: every
 * figure is a string the API sent.
 */
export function OrdersList({
  initial,
  open,
  view = 'all',
  cards = false,
  onOpenCount,
  pollMs,
  refreshSignal,
  onCancelled,
}: {
  initial: ListOrdersResponse;
  open: ListOrdersResponse;
  /** The terminal's bottom panel shows the open orders and the history in separate tabs (M9a); the orders page shows both. */
  /** Show the open orders as cards at every width (the portfolio's side column). */
  cards?: boolean;
  view?: 'all' | 'open' | 'history';
  /** Reports how many orders are open (for a tab label); called when the count changes. */
  onOpenCount?: (count: number) => void;
  /** The refresh interval while the tab is visible (ORDERS_POLL_MS). */
  pollMs: number;
  /** Bump this number to refresh at once (the ticket does after an order is placed). */
  refreshSignal?: number;
  /** Called after a cancel changed something (the terminal redraws its chart lines and totals). */
  onCancelled?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isPhone = useIsPhone() === true;
  const list = usePagedList({
    initial: { items: initial.orders, nextCursor: initial.nextCursor },
    path: '/v1/orders?limit=50',
    schema: ListOrdersResponse,
    pick,
  });
  const [head, setHead] = useState<readonly OrderResponse[]>(initial.orders);
  const [openOrders, setOpenOrders] = useState<readonly OrderResponse[]>(open.orders);
  const [updated, setUpdated] = useState<Readonly<Record<string, OrderResponse>>>({});
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const attempts = useRef(new Map<string, string>());
  const inflight = useRef(new Set<string>());

  // look for what the matcher did (fills, expiries) while the page is open: every `pollMs` while the tab is visible (paused while it
  // is hidden, refreshed at once when it returns), one cycle in flight at a time, aborted on unmount. A refresh is also requested
  // right after the user places or cancels an order (`refreshSignal`, and the Cancel button itself).
  const refreshRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inflight = false;
    let again = false; // a refresh was asked for while one was running
    let controller: AbortController | undefined;
    async function tick(): Promise<void> {
      if (stopped) return;
      if (inflight) {
        again = true;
        return;
      }
      inflight = true;
      controller = new AbortController();
      const [a, b] = await Promise.all([
        clientGet('/v1/orders?limit=50', ListOrdersResponse, controller.signal),
        clientGet('/v1/orders?status=open&limit=100', ListOrdersResponse, controller.signal),
      ]);
      inflight = false;
      if (stopped) return;
      if (a.ok) {
        setHead(a.data.orders);
        setUpdated({});
      }
      if (b.ok) setOpenOrders(b.data.orders);
      if (again) {
        again = false;
        void tick();
        return;
      }
      schedule();
    }
    function schedule(): void {
      if (stopped || document.hidden) return;
      clearTimeout(timer);
      timer = setTimeout(() => void tick(), pollMs);
    }
    const onVisibility = (): void => {
      if (document.hidden) {
        clearTimeout(timer);
        timer = undefined;
      } else void tick();
    };
    refreshRef.current = () => void tick();
    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pollMs]);
  useEffect(() => {
    if (refreshSignal !== undefined && refreshSignal > 0) refreshRef.current();
  }, [refreshSignal]);

  const openCount = openOrders.length;
  useEffect(() => {
    onOpenCount?.(openCount);
  }, [openCount, onOpenCount]);

  async function cancel(o: OrderResponse): Promise<void> {
    if (inflight.current.has(o.id)) return; // a second click while the first is in flight does nothing
    inflight.current.add(o.id);
    setBusy(new Set(inflight.current));
    const key = attempts.current.get(o.id) ?? crypto.randomUUID();
    attempts.current.set(o.id, key);
    const r = await clientRequest('POST', `/v1/orders/${o.id}/cancel`, OrderResponse, {
      headers: { 'Idempotency-Key': key },
    });
    inflight.current.delete(o.id);
    setBusy(new Set(inflight.current));
    if (r.ok) {
      attempts.current.delete(o.id);
      setUpdated((u) => ({ ...u, [o.id]: r.data }));
      setOpenOrders((l) => l.filter((x) => x.id !== o.id));
      setNotice({
        kind: 'ok',
        text: r.data.released ? releasedSentence(r.data.released, o.symbol) : 'Cancelled.',
      });
      router.refresh();
      refreshRef.current(); // the lists change at once, not at the next poll
      onCancelled?.();
      return;
    }
    if (r.kind === 'unauthenticated') {
      router.replace(loginUrlFor(pathname));
      return;
    }
    if (r.kind === 'conflict') {
      attempts.current.delete(o.id);
      setOpenOrders((l) => l.filter((x) => x.id !== o.id));
      setNotice({
        kind: 'error',
        text: 'This order is no longer open, so there is nothing to cancel.',
      });
      router.refresh();
      onCancelled?.();
      return;
    }
    if (isRetryable(r)) {
      // the key is kept: pressing Cancel again is the same request and cannot cancel twice
      setNotice({
        kind: 'error',
        text: "We couldn't confirm the cancel. It may or may not have gone through: press Cancel again, it is safe to retry.",
      });
      return;
    }
    attempts.current.delete(o.id);
    setNotice({ kind: 'error', text: describeFailure(r, 'load').message });
  }

  const headIds = new Set(head.map((o) => o.id));
  const rows = [...head, ...list.items.filter((o) => !headIds.has(o.id))].map(
    (o) => updated[o.id] ?? o,
  );

  if (view !== 'open' && rows.length === 0 && openOrders.length === 0) {
    return (
      <EmptyState title="No orders yet">
        Orders you place appear here, filled, resting, cancelled or rejected, newest first. Pick a
        symbol from the watchlist to place your first trade (
        <Link href="/instruments/AAPL">open the terminal</Link>).
      </EmptyState>
    );
  }
  return (
    <div>
      {view === 'history' ? null : (
        <section
          aria-labelledby="open-orders-title"
          // inside a panel of the same name (the portfolio's) it is a group, not a second landmark of that name
          role={view === 'open' ? 'group' : undefined}
          className="mb-6"
          data-testid="open-orders"
        >
          <h2 id="open-orders-title" className={view === 'all' ? 'lbl mb-2' : 'sr-only'}>
            Open orders
          </h2>
          <div
            role="status"
            aria-live="polite"
            data-testid="cancel-notice"
            className="mb-2 min-h-[0px]"
          >
            {notice === null ? null : (
              <Alert kind={notice.kind === 'ok' ? 'info' : 'error'}>{notice.text}</Alert>
            )}
          </div>
          {openOrders.length === 0 ? (
            <p className="text-[length:var(--fs-body)] text-text-2" data-testid="open-orders-empty">
              No open orders. A limit order that is not filled right away rests here until it fills,
              you cancel it or it expires.
            </p>
          ) : isPhone || cards ? (
            <ul
              role="list"
              aria-label="Open orders"
              data-testid="open-orders-table"
              className="space-y-2"
            >
              {openOrders.map((o) => (
                <li
                  key={o.id}
                  data-testid="open-order-row"
                  data-order-id={o.id}
                  data-symbol={o.symbol}
                  data-side={o.side}
                  className="well p-3 text-[length:var(--fs-body)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5">
                      <span className={`pill ${o.side === 'BUY' ? 'pill-gain' : 'pill-loss'}`}>
                        <span aria-hidden="true">{o.side === 'BUY' ? '▲ ' : '▼ '}</span>
                        LIMIT {o.side}
                      </span>
                      <span className="text-[14px] font-semibold text-text-0">{o.symbol}</span>
                    </span>
                    <span className="num text-[14px] font-semibold text-text-0">
                      {formatQty(o.qty)}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 items-start gap-x-4 gap-y-2 text-[length:var(--fs-body)] [&>div]:flex-col [&>div]:items-start [&>div]:gap-0.5 [&_dd]:text-left [&_dd]:font-semibold [&_dd]:text-text-0">
                    <CardRow label="Placed" value={formatUtcShort(o.createdAt)} />
                    <CardRow label="Type" value={typeLabel(o)} testId="open-order-type" />
                    <CardRow label="Held" value={heldLabel(o) ?? '—'} testId="open-order-held" />
                    <CardRow
                      label="Expires"
                      value={o.expiresAt === null ? '—' : formatUtc(o.expiresAt)}
                      testId="open-order-expires"
                    />
                  </dl>
                  <button
                    type="button"
                    data-testid="cancel-button"
                    data-order-id={o.id}
                    disabled={busy.has(o.id)}
                    aria-busy={busy.has(o.id)}
                    aria-label={`Cancel ${o.side === 'BUY' ? 'buy' : 'sell'} ${formatQty(o.qty)} ${o.symbol} limit order`}
                    onClick={() => void cancel(o)}
                    className={`btn btn-danger btn-sm mt-3 w-full ${cards ? 'md:ml-auto md:flex md:w-auto' : ''}`}
                  >
                    {busy.has(o.id) ? 'Cancelling…' : 'Cancel'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="well relative overflow-x-auto"
              role="region"
              aria-label="Open orders table"
              tabIndex={0}
            >
              <table
                data-stack
                className="table table-tight min-w-[720px]"
                data-testid="open-orders-table"
              >
                <caption className="sr-only">Your open orders</caption>
                <thead>
                  <tr>
                    <th scope="col" className="!text-left">
                      Placed
                    </th>
                    <th scope="col" className="!text-left">
                      Symbol
                    </th>
                    <th scope="col" className="!text-left">
                      Side
                    </th>
                    <th scope="col">Qty</th>
                    <th scope="col" className="!text-left">
                      Type
                    </th>
                    <th scope="col" className="!text-left">
                      Held
                    </th>
                    <th scope="col" className="!text-left">
                      Expires
                    </th>
                    <th scope="col" className="!text-left">
                      <span className="sr-only">Cancel</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {openOrders.map((o) => (
                    <tr
                      key={o.id}
                      data-testid="open-order-row"
                      data-order-id={o.id}
                      data-symbol={o.symbol}
                      data-side={o.side}
                    >
                      <td className="num al whitespace-nowrap text-text-2">
                        {formatUtcShort(o.createdAt)}
                      </td>
                      <th scope="row" className="whitespace-nowrap font-semibold text-text-0">
                        {o.symbol}
                      </th>
                      <td
                        className={`al whitespace-nowrap font-semibold ${o.side === 'BUY' ? 'text-up' : 'text-down'}`}
                      >
                        <span aria-hidden="true">{o.side === 'BUY' ? '▲ ' : '▼ '}</span>
                        {o.side}
                      </td>
                      <td className="num">{formatQty(o.qty)}</td>
                      <td className="num al text-text-1" data-testid="open-order-type">
                        {typeLabel(o)}
                      </td>
                      <td className="num al text-text-1" data-testid="open-order-held">
                        {heldLabel(o) ?? '—'}
                      </td>
                      <td
                        className="num al whitespace-nowrap text-text-2"
                        data-testid="open-order-expires"
                      >
                        {o.expiresAt === null ? '—' : formatUtc(o.expiresAt)}
                      </td>
                      <td>
                        <button
                          type="button"
                          data-testid="cancel-button"
                          data-order-id={o.id}
                          disabled={busy.has(o.id)}
                          aria-busy={busy.has(o.id)}
                          aria-label={`Cancel ${o.side === 'BUY' ? 'buy' : 'sell'} ${formatQty(o.qty)} ${o.symbol} limit order`}
                          onClick={() => void cancel(o)}
                          className="btn btn-danger btn-sm"
                        >
                          {busy.has(o.id) ? 'Cancelling…' : 'Cancel'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {view === 'open' ? null : (
        <>
          <h2 className={view === 'all' ? 'lbl mb-2' : 'sr-only'}>History</h2>
          {isPhone ? (
            <ul
              role="list"
              aria-label="Your orders, newest first"
              data-testid="orders-table"
              className="space-y-2"
            >
              {rows.map((o) => (
                <li
                  key={o.id}
                  data-testid="order-row"
                  data-status={o.status}
                  data-order-id={o.id}
                  data-symbol={o.symbol}
                  data-side={o.side}
                  className="well p-3 text-[length:var(--fs-body)]"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-text-0">
                      {o.symbol}{' '}
                      <span className={`font-medium ${o.side === 'BUY' ? 'text-up' : 'text-down'}`}>
                        <span aria-hidden="true">{o.side === 'BUY' ? '▲ ' : '▼ '}</span>
                        {o.side}
                      </span>
                    </span>
                    <span className="num text-text-0">{formatQty(o.qty)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-3 text-[length:var(--fs-body)]">
                    <span className="num text-text-2">{formatUtcShort(o.createdAt)}</span>
                    <span className="num text-text-1">{typeLabel(o)}</span>
                  </div>
                  <div className="mt-2">
                    {o.status === 'REJECTED' ? (
                      <span data-testid="reject-status">
                        <StatusChip status={o.status} />
                      </span>
                    ) : (
                      <StatusChip status={o.status} />
                    )}
                  </div>
                  <p
                    className="mt-1 text-[length:var(--fs-body)] text-text-1"
                    data-testid="order-result"
                  >
                    {o.status === 'FILLED' && o.execution !== null ? (
                      <span className="num">
                        {formatQty(o.execution.qty)} @ {formatPrice(o.execution.price)} · notional{' '}
                        {formatMoney(o.execution.notional)} · fee {formatMoney(o.execution.fee)}
                      </span>
                    ) : o.status === 'REJECTED' ? (
                      <span data-testid="reject-reason">{rejectMessage(o.rejectCode)}</span>
                    ) : o.status === 'ACCEPTED' ? (
                      <span>Resting until filled, cancelled or expired.</span>
                    ) : o.status === 'CANCELLED' ? (
                      <span>Cancelled by you. Nothing was bought or sold.</span>
                    ) : (
                      <span>Expired. Nothing was bought or sold.</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="well relative overflow-x-auto"
              role="region"
              aria-label="Orders table"
              tabIndex={0}
            >
              <table
                data-stack
                className="table table-tight min-w-[640px] !text-[length:var(--fs-body)]"
                data-testid="orders-table"
              >
                <caption className="sr-only">Your orders, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col" className="!text-left">
                      Time
                    </th>
                    <th scope="col" className="!text-left">
                      Symbol
                    </th>
                    <th scope="col" className="!text-left">
                      Side
                    </th>
                    <th scope="col">Qty</th>
                    <th scope="col" className="!text-left">
                      Type
                    </th>
                    <th scope="col" className="!text-left">
                      Status
                    </th>
                    <th scope="col" className="!text-left">
                      Result
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((o) => (
                    <tr
                      key={o.id}
                      data-testid="order-row"
                      data-status={o.status}
                      data-order-id={o.id}
                      data-symbol={o.symbol}
                      data-side={o.side}
                    >
                      <td className="num al whitespace-nowrap text-text-2">
                        {formatUtcShort(o.createdAt)}
                      </td>
                      <th scope="row" className="whitespace-nowrap font-semibold text-text-0">
                        {o.symbol}
                      </th>
                      <td
                        className={`al whitespace-nowrap font-semibold ${o.side === 'BUY' ? 'text-up' : 'text-down'}`}
                      >
                        <span aria-hidden="true">{o.side === 'BUY' ? '▲ ' : '▼ '}</span>
                        {o.side}
                      </td>
                      <td className="num">{formatQty(o.qty)}</td>
                      <td className="num al text-text-1">{typeLabel(o)}</td>
                      <td className="al whitespace-nowrap">
                        {o.status === 'REJECTED' ? (
                          <span data-testid="reject-status">
                            <StatusChip status={o.status} />
                          </span>
                        ) : (
                          <StatusChip status={o.status} />
                        )}
                      </td>
                      <td className="al min-w-[200px] text-text-2" data-testid="order-result">
                        {o.status === 'FILLED' && o.execution !== null ? (
                          <span className="num">
                            {formatQty(o.execution.qty)} @ {formatPrice(o.execution.price)} ·
                            notional {formatMoney(o.execution.notional)} · fee{' '}
                            {formatMoney(o.execution.fee)}
                          </span>
                        ) : o.status === 'REJECTED' ? (
                          <span data-testid="reject-reason">{rejectMessage(o.rejectCode)}</span>
                        ) : o.status === 'ACCEPTED' ? (
                          <span>Resting until filled, cancelled or expired.</span>
                        ) : o.status === 'CANCELLED' ? (
                          <span>Cancelled by you. Nothing was bought or sold.</span>
                        ) : (
                          <span>Expired. Nothing was bought or sold.</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {list.error === null ? null : (
            <div className="mt-3">
              <Alert kind="error" support={list.error.support}>
                {list.error.message}
              </Alert>
            </div>
          )}
          {list.hasMore ? (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => void list.loadMore()}
                disabled={list.loading}
                aria-busy={list.loading}
                data-testid="load-more"
                className={secondaryButtonClass}
              >
                {list.loading ? 'Loading…' : list.error === null ? 'Load more' : 'Try again'}
              </button>
            </div>
          ) : (
            <p
              className="mt-3 text-center text-[length:var(--fs-body)] text-text-2"
              data-testid="end-of-list"
            >
              That is every order.
            </p>
          )}
        </>
      )}
    </div>
  );
}
