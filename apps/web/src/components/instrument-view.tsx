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
import { HELP_EVENT, SHORTCUT_EVENT } from '../lib/shortcut-events';
import type { ShortcutEvent } from '../lib/shortcut-events';
import { stepIndex, stepInterval } from '../lib/shortcuts';
import { useDepthPoll } from '../lib/use-depth-poll';
import { PHONE_QUERY, useIsPhone } from '../lib/use-is-phone';
import { avatarTone } from './avatar';
import { useWatchlist } from '../lib/use-watchlist';
import { useQuotePoll } from '../lib/use-quote-poll';
import { useDayRange } from '../lib/use-day-range';
import { useChartTrades } from '../lib/use-chart-trades';
import { useWatchlistQuotes } from '../lib/use-watchlist-quotes';
import { AccountFigures } from './term/account-panel';
import { FillsTable } from './term/fills-panel';
import { BlotterTabs, PaneTabs } from './term/pane-tabs';
import type { BlotterPane } from './term/pane-tabs';
import { Panel } from './term/panel';
import type { Pane } from './term/panel';
import { TickerTape } from './term/ticker-tape';
import { QuoteTicks } from './term/ticks-panel';
import type { OrderKind } from '../lib/ticket';
import { TRADE_EVENT } from './app-nav';
import { OrdersBody, PositionsBody, PositionsTitle } from './bottom-panel';
import { ChartPanel } from './chart-panel';
import { DepthBook } from './depth-book';
import { OrderTicket } from './order-ticket';
import { FullScreenDrawer, PhoneActionBar } from './phone-parts';
import { TicketSheet } from './ticket-sheet';
import { QuotePanel } from './quote-panel';
import { usePortfolio } from './terminal-chrome';
import { WatchlistRail, WatchStar } from './watchlist-rail';
import { Alert } from './ui';

/** The status badge of an instrument: a word and a glyph, never colour alone. */
export function StatusBadge({ status }: { status: InstrumentItem['status'] }) {
  const v = statusView(status);
  // a normal ("Active") instrument needs no pill: the status dot of the quote says it; only a problem is shown
  if (v.tone === 'ok')
    return (
      <span data-testid="instrument-status" data-status={status} className="sr-only">
        {v.label}
      </span>
    );
  const tone = v.tone === 'warn' ? 'text-warn' : 'text-down';
  return (
    <span data-testid="instrument-status" data-status={status} className={`chip ${tone}`}>
      <span aria-hidden="true">{v.tone === 'warn' ? '▲' : '✕'}</span>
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
    <section
      aria-labelledby="position-title"
      data-testid="position-panel"
      className="border-t border-line px-2.5 py-1.5"
    >
      <h3
        id="position-title"
        className="mb-0.5 text-[length:var(--fs-label)] uppercase tracking-[0.08em] text-text-2"
      >
        Your position in {symbol}
      </h3>
      {position === undefined ? (
        <p className="text-[length:var(--fs-body)] text-text-2" data-testid="position-error">
          Your position is not available right now.
        </p>
      ) : position === null ? (
        <p className="text-[length:var(--fs-body)] text-text-1" data-testid="position-none">
          You do not hold {symbol}.
        </p>
      ) : (
        <dl className="num grid grid-cols-[auto_1fr] gap-x-4">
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
      <dl className="num grid grid-cols-[auto_1fr] gap-x-4">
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
    <section
      aria-labelledby="recent-title"
      data-testid="recent-orders"
      className="mt-2 border-t border-line pt-1"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3
          id="recent-title"
          className="text-[length:var(--fs-label)] uppercase tracking-[0.08em] text-text-2"
        >
          Recent orders in {symbol}
        </h3>
        <Link
          href="/orders"
          className="inline-flex min-h-6 items-center text-[length:var(--fs-label)]"
        >
          All orders
        </Link>
      </div>
      {orders === null ? (
        <p className="text-[length:var(--fs-body)] text-text-2">
          Your recent orders are not available right now.
        </p>
      ) : orders.length === 0 ? (
        <p className="py-1 text-text-2">
          <span className="text-text-0">No {symbol} orders yet.</span> Orders you place in this
          instrument appear here.
        </p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {orders.map((o) => (
            <li
              key={o.id}
              data-testid="recent-order"
              data-status={o.status}
              data-order-id={o.id}
              data-side={o.side}
              className="py-1 text-[length:var(--fs-label)]"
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
/** The round symbol on the rail: a coin sign for crypto, the first letter for everything else (original art, no logos). */
const COIN_SIGNS: Readonly<Record<string, string>> = {
  'BTC-USD': '₿',
  'ETH-USD': 'Ξ',
  'SOL-USD': '◎',
  'XRP-USD': '✕',
  'DOGE-USD': 'Ð',
};
function railGlyph(symbol: string): string {
  return COIN_SIGNS[symbol] ?? symbol.slice(0, 1);
}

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
  const [railOpen, setRailOpen] = useState(false);
  // the phone book starts with 8 levels ("Show more" asks for 15, then 25); a wider screen uses the API default
  const [phoneLevels, setPhoneLevels] = useState(8);
  const depth = useDepthPoll(
    instrument.symbol,
    props.quotePollMs,
    isPhone === true ? phoneLevels : undefined,
  );
  const watchlist = useWatchlist();
  const quotes = useWatchlistQuotes(watchlist.state.symbols, props.quotePollMs, watchlist.loaded);
  const dayRange = useDayRange(instrument.symbol);
  // at 1100 px and below one panel shows at a time
  const [pane, setPane] = useState<Pane>('chart');
  const [blotter, setBlotter] = useState<BlotterPane>('positions');
  const portfolio = usePortfolio();
  const [ticketKind, setTicketKind] = useState<OrderKind>('MARKET');
  const [interval, setInterval] = useState<CandleInterval>('15m');
  const [sideCmd, setSideCmd] = useState<{ side: 'BUY' | 'SELL'; seq: number } | null>(null);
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
  const [openCount, setOpenCount] = useState<number | null>(null);
  const trades = useChartTrades(instrument.symbol, props.ordersPollMs, ordersRefresh);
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
        if (isPhone !== true) setPane('ticket'); // where the picked price goes (one panel at a time)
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

  // the terminal's own keys (D-106), decided by the shell's one handler: UI state only, never an order
  useEffect(() => {
    const heard = (e: Event): void => {
      const action = (e as ShortcutEvent).detail;
      if (action.type === 'side')
        setSideCmd((c) => ({ side: action.side, seq: (c?.seq ?? 0) + 1 }));
      else if (action.type === 'interval') setInterval((i) => stepInterval(i, action.delta));
      else if (action.type === 'watch') {
        const links = [...document.querySelectorAll<HTMLElement>('[data-testid="watch-link"]')];
        if (links.length === 0) return;
        const at = links.findIndex((l) => l === document.activeElement);
        const from =
          at >= 0 ? at : links.findIndex((l) => l.getAttribute('aria-current') === 'page');
        links[stepIndex(from, action.delta, links.length)]?.focus();
      } else return;
      e.preventDefault();
    };
    window.addEventListener(SHORTCUT_EVENT, heard);
    return () => window.removeEventListener(SHORTCUT_EVENT, heard);
  }, []);

  // the page title follows the price: "AAPL 195.00 · Nandi" (the title is not a live region: nothing is announced)
  const last = poll.quote.last;
  useEffect(() => {
    document.title = `${instrument.symbol}${last === undefined ? '' : ` ${formatPrice(last)}`} · Nandi`;
  }, [instrument.symbol, last]);
  const starred = watchlist.state.symbols.includes(instrument.symbol);
  return (
    <div data-testid="instrument-page" data-symbol={instrument.symbol} className="term">
      <TickerTape symbols={watchlist.state.symbols} quotes={quotes.quotes} />
      <PaneTabs active={pane} onPick={setPane} />
      {sv.explanation === null ? null : (
        <div className="px-2 py-1" data-testid="status-explanation">
          <Alert kind="info">{sv.explanation}</Alert>
        </div>
      )}
      <div className="term-grid">
        <aside
          aria-label="Watchlist and account"
          data-testid="terminal-rail"
          data-open={railOpen ? 'true' : 'false'}
          className="term-col term-rail-col"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setRailOpen(false);
          }}
        >
          {/* desktop: a slim rail of symbols; the full watchlist opens over the chart (phone and tablet keep the panel) */}
          <div className="term-rail">
            <button
              type="button"
              data-testid="rail-toggle"
              aria-expanded={railOpen}
              aria-label={railOpen ? 'Close the watchlist' : 'Open the watchlist'}
              onClick={() => setRailOpen((o) => !o)}
              className="term-rail-btn"
            >
              <span aria-hidden="true">{railOpen ? '‹' : '›'}</span>
            </button>
            <nav aria-label="Watchlist symbols" className="term-rail-list">
              {watchlist.state.symbols.map((s) => (
                <Link
                  key={s}
                  href={`/instruments/${encodeURIComponent(s)}`}
                  data-testid="rail-link"
                  aria-label={s}
                  aria-current={s === instrument.symbol ? 'page' : undefined}
                  title={s}
                  className="term-rail-badge"
                >
                  <span aria-hidden="true" className={`avatar ${avatarTone(s)}`}>
                    {railGlyph(s)}
                  </span>
                </Link>
              ))}
            </nav>
          </div>
          <Panel
            n={1}
            title="Watchlist"
            meta={`${String(watchlist.state.symbols.length)} · SIM`}
            pane="watch"
            active={pane}
            className="flex-1"
          >
            {isPhone === true ? null : (
              <WatchlistRail
                current={instrument.symbol}
                currentName={instrument.name}
                quotes={quotes}
                watchlist={watchlist}
                onSelect={() => setRailOpen(false)}
              />
            )}
          </Panel>
          <Panel
            n={2}
            title="Account"
            meta="USD"
            pane="account"
            active={pane}
            className="flex-none"
          >
            <AccountFigures p={portfolio.data} failed={portfolio.failed} />
            <PositionPanel
              symbol={instrument.symbol}
              position={props.position}
              buyingPower={portfolio.data === null ? null : portfolio.data.cash}
            />
          </Panel>
        </aside>
        <div data-testid="terminal-center" className="term-col">
          <Panel
            n={3}
            title={`${instrument.symbol} · Chart`}
            meta={`${interval} · SIM`}
            pane="chart"
            active={pane}
            className="flex-1"
          >
            <QuotePanel
              instrument={instrument}
              quote={poll.quote}
              market={props.market}
              refreshFailed={poll.refreshFailed}
              dayRange={dayRange}
              status={<StatusBadge status={instrument.status} />}
              identity={
                <div className="min-w-0 max-w-[200px]">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <h1 className="flex flex-wrap items-baseline gap-x-2">
                      <span
                        className="cond text-[18px] font-semibold leading-6 tracking-[0.04em] text-accent"
                        data-testid="instrument-symbol"
                      >
                        {instrument.symbol}
                      </span>
                    </h1>
                    <WatchStar
                      symbol={instrument.symbol}
                      on={starred}
                      disabled={watchlist.full}
                      onToggle={() => watchlist.toggle(instrument.symbol)}
                      className="!size-6"
                    />
                    <button
                      type="button"
                      data-testid="shortcuts-open"
                      onClick={() => window.dispatchEvent(new Event(HELP_EVENT))}
                      aria-label="Keyboard shortcuts"
                      title="Keyboard shortcuts"
                      className="inline-flex size-6 items-center justify-center border border-line text-[length:var(--fs-label)] text-text-2 hover:bg-bg-3 hover:text-text-0 max-md:hidden"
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
                  <p className="text-[length:var(--fs-label)] uppercase leading-[1.3] text-text-2">
                    <span data-testid="instrument-name">{instrument.name}</span>
                    <span>
                      · {ASSET_CLASS_LABELS[instrument.assetClass]} · {instrument.source}
                    </span>
                    <span>
                      {instrument.assetClass === 'CRYPTO' ? '' : `· ${instrument.exchange} `}·{' '}
                      {instrument.currency}
                    </span>
                  </p>
                </div>
              }
            />
            <ChartPanel
              instrument={instrument}
              quote={poll.quote}
              interval={interval}
              onIntervalChange={setInterval}
              trades={trades}
              position={
                portfolio.data?.positions.find((p) => p.symbol === instrument.symbol) ?? null
              }
              portfolioAt={portfolio.data?.generatedAt ?? null}
            />
          </Panel>
        </div>
        <aside aria-label="Order ticket and book" data-testid="terminal-right" className="term-col">
          <Panel
            n={4}
            title="Order ticket"
            meta="QBX-1 · SIM"
            pane="ticket"
            active={pane}
            className="term-ticket"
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
          </Panel>
          <Panel
            n={5}
            title="Depth"
            meta="INDICATIVE"
            pane="depth"
            active={pane}
            className="term-depth"
          >
            {bookNode}
          </Panel>
        </aside>
        <div data-testid="terminal-bottom" className="term-blot" data-blotter={blotter}>
          <BlotterTabs active={blotter} onPick={setBlotter} openCount={openCount} />
          <div className="term-col">
            <Panel
              n={6}
              title={<PositionsTitle />}
              meta={
                openCount === null ? undefined : (
                  <span data-testid="orders-open-count">Open orders {String(openCount)}</span>
                )
              }
              pane="positions"
              active={pane}
              className="flex-1"
            >
              <PositionsBody current={instrument.symbol} />
            </Panel>
            <Panel n={7} title="Orders" pane="orders" active={pane} className="flex-1">
              <OrdersBody
                ordersPollMs={props.ordersPollMs}
                refreshSignal={ordersRefresh}
                onCount={setOpenCount}
                onCancelled={() => {
                  depth.refreshNow();
                  portfolio.refreshNow();
                  setOrdersRefresh((n) => n + 1);
                }}
              >
                <RecentOrders symbol={instrument.symbol} orders={props.orders} />
              </OrdersBody>
            </Panel>
          </div>
          <Panel n={8} title="Recent fills" meta="LEDGER-POSTED" pane="fills" active={pane}>
            <FillsTable pollMs={props.ordersPollMs} refreshSignal={ordersRefresh} />
          </Panel>
          <Panel n={9} title="Quote ticks" meta={instrument.symbol} pane="ticks" active={pane}>
            <QuoteTicks quote={poll.quote} />
          </Panel>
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
            quotes={quotes}
            watchlist={watchlist}
            full
            onSelect={() => setWatchOpen(false)}
          />
        ) : null}
      </FullScreenDrawer>
    </div>
  );
}
