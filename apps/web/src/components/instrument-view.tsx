'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CandleInterval,
  InstrumentItem,
  MarketStatusResponse,
  OrderResponse,
  PositionResponse,
  QuoteItem,
} from '@vantage/contracts';
import { formatUtcShort } from '../lib/format';
import { DASH, formatMoney, formatPrice, formatQty, isZeroDecimal } from '../lib/money';
import { ASSET_CLASS_LABELS, statusView } from '../lib/market';
import { rejectMessage } from '../lib/reject-copy';
import {
  browserStorageOrNull,
  loadShortcutsEnabled,
  resolveShortcut,
  saveShortcutsEnabled,
  stepIndex,
  stepInterval,
} from '../lib/shortcuts';
import { useDepthPoll } from '../lib/use-depth-poll';
import { PHONE_QUERY, useIsPhone } from '../lib/use-is-phone';
import { useWatchlist } from '../lib/use-watchlist';
import { useQuotePoll } from '../lib/use-quote-poll';
import type { OrderKind } from '../lib/ticket';
import { Avatar } from './avatar';
import { TRADE_EVENT } from './app-nav';
import { BottomPanel } from './bottom-panel';
import { ChartPanel } from './chart-panel';
import { DepthBook } from './depth-book';
import { OrderTicket } from './order-ticket';
import { FullScreenDrawer, PhoneActionBar } from './phone-parts';
import { TicketSheet } from './ticket-sheet';
import { ShortcutsHelp } from './shortcuts-help';
import { QuotePanel } from './quote-panel';
import { usePortfolio } from './terminal-chrome';
import { WatchlistRail, WatchStar } from './watchlist-rail';
import { Alert, EmptyState } from './ui';

/** The status badge of an instrument: a word and a glyph, never colour alone. */
export function StatusBadge({ status }: { status: InstrumentItem['status'] }) {
  const v = statusView(status);
  const tone = v.tone === 'ok' ? 'text-up' : v.tone === 'warn' ? 'text-warn' : 'text-down';
  return (
    <span data-testid="instrument-status" data-status={status} className={`chip ${tone}`}>
      <span aria-hidden="true">{v.tone === 'ok' ? '●' : v.tone === 'warn' ? '▲' : '✕'}</span>
      {v.label}
    </span>
  );
}

function PositionPanel({
  symbol,
  position,
  buyingPower,
}: {
  symbol: string;
  position: PositionResponse | null | undefined;
  /** The free cash, a string from the portfolio endpoint (null when it could not be read). */
  buyingPower: string | null;
}) {
  return (
    <section aria-labelledby="position-title" data-testid="position-panel" className="card p-4">
      <h2 id="position-title" className="lbl mb-3">
        Your position
      </h2>
      {position === undefined ? (
        <p className="text-[13px] text-text-2" data-testid="position-error">
          Your position is not available right now.
        </p>
      ) : position === null ? (
        <p className="text-[13px] text-text-1" data-testid="position-none">
          You do not hold {symbol}.
        </p>
      ) : (
        <dl className="num grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
          <dt className="text-text-2">Shares</dt>
          <dd className="text-right text-text-0" data-testid="position-qty">
            {formatQty(position.qty)}
          </dd>
          {isZeroDecimal(position.qtyReserved) ? null : (
            <>
              <dt className="text-text-2">Reserved for open orders</dt>
              <dd className="text-right text-text-0" data-testid="position-reserved">
                {formatQty(position.qtyReserved)}
              </dd>
            </>
          )}
          <dt className="text-text-2">Average cost</dt>
          <dd className="text-right text-text-0" data-testid="position-avg-cost">
            {formatPrice(position.avgCost)}
          </dd>
        </dl>
      )}
      <dl className="num mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-line pt-3 text-[13px]">
        <dt className="text-text-2">Buying power</dt>
        <dd className="text-right text-text-0" data-testid="buying-power">
          {buyingPower === null ? DASH : '$' + formatMoney(buyingPower)}
        </dd>
      </dl>
    </section>
  );
}

function RecentOrders({
  symbol,
  orders,
}: {
  symbol: string;
  orders: readonly OrderResponse[] | null;
}) {
  return (
    <section aria-labelledby="recent-title" data-testid="recent-orders" className="card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="recent-title" className="lbl">
          Recent orders in {symbol}
        </h2>
        <Link href="/orders" className="text-[12px]">
          All orders
        </Link>
      </div>
      {orders === null ? (
        <p className="text-[13px] text-text-2">Your recent orders are not available right now.</p>
      ) : orders.length === 0 ? (
        <EmptyState title={`No ${symbol} orders yet`}>
          Orders you place in this instrument appear here.
        </EmptyState>
      ) : (
        <ul className="well divide-y divide-line">
          {orders.map((o) => (
            <li
              key={o.id}
              data-testid="recent-order"
              data-status={o.status}
              className="px-3 py-2 text-[12px]"
            >
              <span className="num text-text-2">{formatUtcShort(o.createdAt)}</span>{' '}
              <span className={`font-medium ${o.side === 'BUY' ? 'text-up' : 'text-down'}`}>
                <span aria-hidden="true">{o.side === 'BUY' ? '▲ ' : '▼ '}</span>
                {o.side}
              </span>{' '}
              <span className="num text-text-0">{formatQty(o.qty)}</span> ·{' '}
              {o.status === 'FILLED' && o.execution !== null ? (
                <span className="num">
                  <span aria-hidden="true" className="text-up">
                    ✓{' '}
                  </span>
                  Filled @ {formatPrice(o.execution.price)}, fee {formatMoney(o.execution.fee)}
                </span>
              ) : o.status === 'ACCEPTED' ? (
                <span data-testid="recent-order-open">
                  <span aria-hidden="true" className="text-accent">
                    ●{' '}
                  </span>
                  Open: resting until filled, cancelled or expired
                </span>
              ) : o.status === 'CANCELLED' || o.status === 'EXPIRED' ? (
                <span>
                  <span aria-hidden="true" className="text-text-2">
                    ○{' '}
                  </span>
                  {o.status === 'CANCELLED' ? 'Cancelled' : 'Expired'}: the reserved amount was
                  released
                </span>
              ) : (
                <span>
                  <span aria-hidden="true" className="text-down">
                    ✕{' '}
                  </span>
                  Rejected: {rejectMessage(o.rejectCode)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The trading terminal (M9a, Terminal.dc.html): watchlist rail, chart centre, order ticket and book on the right, positions /
 * open orders / history underneath. The first render comes from the server; the quote then refreshes itself. Layout:
 * >= 1280 px three columns (270 | 1fr | 330); 1024 to 1279 a narrow symbol-only rail, the ticket and the book under the chart;
 * below 1024 one column (the phone layout is M9b: only "no horizontal scroll" is guaranteed there).
 */
export function InstrumentView(props: {
  instrument: InstrumentItem;
  initialQuote: QuoteItem;
  market: MarketStatusResponse | null;
  position: PositionResponse | null | undefined;
  orders: readonly OrderResponse[] | null;
  quotePollMs: number;
  ordersPollMs: number;
}) {
  const { instrument } = props;
  const poll = useQuotePoll(instrument.symbol, props.initialQuote, props.quotePollMs);
  const isPhone = useIsPhone();
  // the phone book starts with 8 levels ("Show more" asks for 15, then 25); a wider screen uses the API default
  const [phoneLevels, setPhoneLevels] = useState(8);
  const depth = useDepthPoll(
    instrument.symbol,
    props.quotePollMs,
    isPhone === true ? phoneLevels : undefined,
  );
  const watchlist = useWatchlist();
  const portfolio = usePortfolio();
  const [ticketKind, setTicketKind] = useState<OrderKind>('MARKET');
  const [interval, setInterval] = useState<CandleInterval>('15m');
  const [sideCmd, setSideCmd] = useState<{ side: 'BUY' | 'SELL'; seq: number } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [kindCmd, setKindCmd] = useState<{ kind: OrderKind; seq: number } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reopen, setReopen] = useState(0);
  const [watchOpen, setWatchOpen] = useState(false);
  const [ticketPhase, setTicketPhase] = useState<{ phase: string; outcome: string | null }>({
    phase: 'idle',
    outcome: null,
  });
  const opener = useRef<HTMLElement | null>(null);
  const wasDone = useRef(false);
  const [ordersRefresh, setOrdersRefresh] = useState(0);
  const [shortcutsOn, setShortcutsOn] = useState(true);
  const [pick, setPick] = useState<{ price: string; seq: number } | null>(null);
  const sv = statusView(instrument.status);

  // the phone sheet: it cannot be closed while an order is being sent; after the result is closed it closes too
  const locked = ticketPhase.phase === 'submitting';
  const closeSheet = useCallback((): void => {
    setSheetOpen(false);
    const el = opener.current;
    if (el !== null) setTimeout(() => el.focus(), 0); // focus returns to the control that opened the sheet
  }, []);
  useEffect(() => {
    if (ticketPhase.phase === 'done') wasDone.current = true;
    else if (ticketPhase.phase === 'idle' && wasDone.current) {
      wasDone.current = false;
      if (sheetOpen) closeSheet();
    }
  }, [ticketPhase.phase, sheetOpen, closeSheet]);

  const bookNode = (
    <DepthBook
      symbol={instrument.symbol}
      state={depth.state}
      canPick={isPhone === true || ticketKind === 'LIMIT'}
      onPick={(price) => {
        setPick((p) => ({ price, seq: (p?.seq ?? 0) + 1 }));
        if (isPhone === true) {
          setKindCmd((c) => ({ kind: 'LIMIT', seq: (c?.seq ?? 0) + 1 }));
          opener.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setSheetOpen(true);
        }
      }}
      onShowMore={
        isPhone === true && phoneLevels < 25
          ? () => setPhoneLevels((n) => (n < 15 ? 15 : 25))
          : undefined
      }
    />
  );
  const openSheet = (side: 'BUY' | 'SELL', from: HTMLElement): void => {
    opener.current = from;
    setSideCmd((c) => ({ side, seq: (c?.seq ?? 0) + 1 }));
    setReopen((n) => n + 1); // an uncertain order that was dismissed shows "Retry safely" again
    setSheetOpen(true);
  };

  // the phone's "Trade" tab (and a link that arrived with #trade) opens the ticket sheet
  useEffect(() => {
    const open = (): void => {
      if (!window.matchMedia(PHONE_QUERY).matches) return;
      const from = document.querySelector<HTMLElement>('[data-testid="tab-trade"]');
      if (from !== null) openSheet('BUY', from);
    };
    window.addEventListener(TRADE_EVENT, open);
    if (window.location.hash === '#trade') {
      window.history.replaceState(null, '', window.location.pathname);
      open();
    }
    return () => window.removeEventListener(TRADE_EVENT, open);
  }, []);

  // the saved on/off choice of the shortcuts (this browser only)
  useEffect(() => {
    setShortcutsOn(loadShortcutsEnabled(browserStorageOrNull()));
  }, []);

  // keyboard shortcuts (D-106): UI state only, never an order; inactive while typing and while a dialog is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const action = resolveShortcut(e, e.target as HTMLElement | null, {
        enabled: shortcutsOn,
        dialogOpen: helpOpen || document.querySelector('dialog[open]') !== null,
      });
      if (action === null) return;
      if (action.type === 'side')
        setSideCmd((c) => ({ side: action.side, seq: (c?.seq ?? 0) + 1 }));
      else if (action.type === 'interval') setInterval((i) => stepInterval(i, action.delta));
      else if (action.type === 'help') setHelpOpen(true);
      else {
        const links = [...document.querySelectorAll<HTMLElement>('[data-testid="watch-link"]')];
        if (links.length === 0) return;
        const at = links.findIndex((l) => l === document.activeElement);
        const from =
          at >= 0 ? at : links.findIndex((l) => l.getAttribute('aria-current') === 'page');
        const next = stepIndex(from, action.delta, links.length);
        links[next]?.focus();
      }
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shortcutsOn, helpOpen]);

  // the page title follows the price: "AAPL 195.00 · VANTAGE" (the title is not a live region: nothing is announced)
  const last = poll.quote.last;
  useEffect(() => {
    document.title = `${instrument.symbol}${last === undefined ? '' : ` ${formatPrice(last)}`} · VANTAGE`;
  }, [instrument.symbol, last]);
  return (
    <div data-testid="instrument-page" data-symbol={instrument.symbol}>
      {sv.explanation === null ? null : (
        <div className="px-3 pt-3 md:px-4 lg:px-5" data-testid="status-explanation">
          <Alert kind="info">{sv.explanation}</Alert>
        </div>
      )}
      {/* >= 1280: rail | chart over tables | ticket, book, position. 1024-1279: narrow rail, ticket and book under the chart. */}
      <div className="grid grid-cols-1 gap-1.5 p-1.5 lg:grid-cols-[152px_minmax(0,1fr)] xl:grid-cols-[268px_minmax(0,1fr)_344px] xl:grid-rows-[auto_1fr]">
        <aside
          aria-label="Watchlist"
          data-testid="terminal-rail"
          className="card order-4 overflow-y-auto max-md:hidden lg:order-none lg:row-span-3 lg:max-h-[calc(100dvh-var(--banner-h)-var(--topbar-h)-0.75rem)] lg:min-h-[620px] lg:self-start xl:h-[calc(100dvh-var(--banner-h)-var(--topbar-h)-0.75rem)] xl:sticky xl:top-[calc(var(--banner-h)+var(--topbar-h)+0.375rem)] xl:row-span-2"
        >
          {isPhone === true ? null : (
            <WatchlistRail
              current={instrument.symbol}
              currentName={instrument.name}
              pollMs={props.quotePollMs}
              watchlist={watchlist}
            />
          )}
        </aside>
        <section
          aria-label="Chart"
          data-testid="terminal-center"
          className="card order-1 flex min-w-0 flex-col gap-2 p-4 md:px-5 lg:order-none lg:col-start-2 xl:row-start-1"
        >
          <QuotePanel
            instrument={instrument}
            quote={poll.quote}
            market={props.market}
            refreshFailed={poll.refreshFailed}
            identity={
              <div className="flex min-w-0 items-start gap-3.5">
                <Avatar symbol={instrument.symbol} size="lg" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h1 className="flex flex-wrap items-baseline gap-x-2.5 text-[17px] font-semibold leading-6 text-text-0">
                      <span className="num" data-testid="instrument-symbol">
                        {instrument.symbol}
                      </span>
                      <span
                        className="text-[13px] font-normal text-text-3"
                        data-testid="instrument-name"
                      >
                        {instrument.name}
                      </span>
                    </h1>
                    <WatchStar
                      symbol={instrument.symbol}
                      on={watchlist.state.symbols.includes(instrument.symbol)}
                      disabled={watchlist.full}
                      onToggle={() => watchlist.toggle(instrument.symbol)}
                    />
                    <button
                      type="button"
                      data-testid="shortcuts-open"
                      onClick={() => setHelpOpen(true)}
                      aria-label="Keyboard shortcuts"
                      title="Keyboard shortcuts"
                      className="inline-flex size-7 items-center justify-center rounded-md border border-line text-[12px] text-text-2 hover:bg-bg-3 hover:text-text-0 max-md:hidden"
                    >
                      ?
                    </button>
                    <button
                      type="button"
                      data-testid="watchlist-open"
                      onClick={() => setWatchOpen(true)}
                      className="btn btn-ghost btn-sm md:hidden"
                    >
                      Watchlist
                    </button>
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-text-3">
                    <span className="chip">
                      {ASSET_CLASS_LABELS[instrument.assetClass]} · {instrument.source}
                    </span>
                    <span>
                      {instrument.assetClass === 'CRYPTO' ? '' : `${instrument.exchange} · `}
                      {instrument.currency}
                    </span>
                    <StatusBadge status={instrument.status} />
                  </p>
                </div>
              </div>
            }
          />
          <ChartPanel
            instrument={instrument}
            quote={poll.quote}
            interval={interval}
            onIntervalChange={setInterval}
          />
        </section>
        <aside
          aria-label="Order ticket and book"
          data-testid="terminal-right"
          className="order-2 grid min-w-0 content-start gap-3 md:gap-1.5 lg:order-none lg:col-start-2 lg:grid-cols-2 xl:col-start-3 xl:row-span-2 xl:row-start-1 xl:grid-cols-1"
        >
          <TicketSheet open={sheetOpen} locked={locked} onClose={closeSheet}>
            <OrderTicket
              instrument={instrument}
              quote={poll.quote}
              refreshFailed={poll.refreshFailed}
              refreshQuote={poll.refreshNow}
              position={props.position}
              onKindChange={setTicketKind}
              pricePick={pick}
              sideCommand={sideCmd}
              kindCommand={kindCmd}
              onPhaseChange={setTicketPhase}
              keepAttemptOnDismiss={isPhone === true}
              reopenSignal={reopen}
              onSettled={() => {
                depth.refreshNow();
                portfolio.refreshNow();
                setOrdersRefresh((n) => n + 1);
              }}
            />
          </TicketSheet>
          <div className="space-y-3 md:space-y-1.5">
            {isPhone === true ? null : bookNode}
            <PositionPanel
              symbol={instrument.symbol}
              position={props.position}
              buyingPower={portfolio.data === null ? null : portfolio.data.cash}
            />
          </div>
        </aside>
        <div className="order-3 flex min-w-0 flex-col gap-3 self-start md:gap-1.5 lg:order-none lg:col-start-2 xl:row-start-2">
          <BottomPanel
            current={instrument.symbol}
            ordersPollMs={props.ordersPollMs}
            refreshSignal={ordersRefresh}
            bookPanel={isPhone === true ? bookNode : undefined}
          />
          <RecentOrders symbol={instrument.symbol} orders={props.orders} />
        </div>
      </div>
      <PhoneActionBar onBuy={(el) => openSheet('BUY', el)} onSell={(el) => openSheet('SELL', el)} />
      <FullScreenDrawer
        open={watchOpen && isPhone === true}
        onClose={() => setWatchOpen(false)}
        title="Watchlist"
        testId="watchlist-drawer"
      >
        {watchOpen && isPhone === true ? (
          <WatchlistRail
            current={instrument.symbol}
            currentName={instrument.name}
            pollMs={props.quotePollMs}
            watchlist={watchlist}
            full
            onSelect={() => setWatchOpen(false)}
          />
        ) : null}
      </FullScreenDrawer>
      <ShortcutsHelp
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        enabled={shortcutsOn}
        onEnabledChange={(on) => {
          setShortcutsOn(on);
          saveShortcutsEnabled(browserStorageOrNull(), on);
        }}
      />
    </div>
  );
}
