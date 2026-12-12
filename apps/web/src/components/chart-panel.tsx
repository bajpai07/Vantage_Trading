'use client';

// The chart panel (M9a T3, D-103, D-105): interval tabs, the candlestick chart with a volume strip, the crosshair legend and the
// honest states. The chart library is loaded dynamically, on the instrument page only. Candles come from the existing
// GET /v1/market/candles contract: ONE request per interval switch (limit 200), then a bounded refresh of the latest two candles
// every REFRESH_MS while the tab is visible and the quote is live (the forming candle moves; closed candles never change). The
// legend, the last price and the header show the exact server strings, looked up by candle time; the only numbers made here go to
// the chart library through lib/chart-data.ts (pixels only).
import dynamic from 'next/dynamic';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CandlesResponse } from '@vantage/contracts';
import type {
  CandleInterval,
  CandleItem,
  InstrumentItem,
  PortfolioPosition,
  QuoteItem,
} from '@vantage/contracts';
import { toPlotSeries } from '../lib/chart-data';
import { mergeCandles } from '../lib/candles-merge';
import { clientGet } from '../lib/client-api';
import { formatUtc } from '../lib/format';
import { DASH, formatPrice, formatQty } from '../lib/money';
import { browserStorageOrNull } from '../lib/shortcuts';
import {
  limitLines,
  loadTradesShown,
  positionLine,
  saveTradesShown,
  toMarkers,
} from '../lib/trade-overlay';
import type { ChartTrades } from '../lib/use-chart-trades';
import { FillList, OrderLegend, PositionStrip } from './position-strip';
import type { ChartKind } from './price-chart';
import { Alert, secondaryButtonClass } from './ui';

/** Height of the chart area (the price pane plus the 56 px volume strip). */
export const CHART_HEIGHT = 440;
/** The forming candle is refreshed this often while the tab is visible (bounded: at most 12 requests a minute). */
export const REFRESH_MS = 5000;
const FIRST_LIMIT = 200;
const A11Y_ROWS = 8;

function ChartSkeleton() {
  return <div data-testid="chart-skeleton" aria-hidden="true" className="skeleton term-canvas" />;
}

// the library is a separate chunk, fetched only when this page asks for it
const PriceChart = dynamic(() => import('./price-chart'), { ssr: false, loading: ChartSkeleton });

type Data =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error' }
  | { readonly kind: 'unavailable' }
  | {
      readonly kind: 'ready';
      readonly items: readonly CandleItem[];
      readonly synthetic: boolean;
      readonly source: string;
    };

const LIVE = new Set(['REAL_TIME', 'DELAYED']);

function Legend({ candle, forming }: { candle: CandleItem | undefined; forming: boolean }) {
  if (candle === undefined)
    return (
      <p className="text-[length:var(--fs-body)] text-text-2" data-testid="chart-legend">
        {DASH}
      </p>
    );
  return (
    <p
      className="num flex flex-wrap gap-x-3 gap-y-0.5 text-[length:var(--fs-label)] text-text-3"
      data-testid="chart-legend"
      aria-live="off"
    >
      <span data-testid="legend-time">{formatUtc(candle.t)}</span>
      <span>
        O{' '}
        <b data-testid="legend-o" className="font-medium text-text-1">
          {formatPrice(candle.o)}
        </b>
      </span>
      <span>
        H{' '}
        <b data-testid="legend-h" className="font-medium text-text-1">
          {formatPrice(candle.h)}
        </b>
      </span>
      <span>
        L{' '}
        <b data-testid="legend-l" className="font-medium text-text-1">
          {formatPrice(candle.l)}
        </b>
      </span>
      <span>
        C{' '}
        <b data-testid="legend-c" className="font-medium text-text-1">
          {formatPrice(candle.c)}
        </b>
      </span>
      <span>
        Vol{' '}
        <b data-testid="legend-v" className="font-medium text-text-1">
          {formatQty(candle.v)}
        </b>
      </span>
      {forming ? <span className="text-text-2">forming</span> : null}
    </p>
  );
}

// D-123: candlesticks are the default and the line is the alternative. The choice lasts for this visit: it is kept in
// memory only (not stored), so moving to another symbol keeps it and a reload starts with candles again. Only a click in
// the browser changes it, so the server always renders the default.
let sessionKind: ChartKind = 'candles';
const KIND_LABELS = { candles: 'Candles', line: 'Line', area: 'Area' } as const;
// the studies stay on or off for the visit, like the style
let sessionStudies = { volume: true, ema: false };

/** The interval menu: groups and plain-language labels. */
const IV_GROUPS = [
  [
    'Minutes',
    [
      ['1m', '1 minute'],
      ['5m', '5 minutes'],
      ['15m', '15 minutes'],
    ],
  ],
  [
    'Hours',
    [
      ['1h', '1 hour'],
      ['4h', '4 hours'],
    ],
  ],
  ['Days', [['1d', '1 day']]],
] as const satisfies ReadonlyArray<
  readonly [string, ReadonlyArray<readonly [CandleInterval, string]>]
>;

/**
 * The chart panel. `interval` is owned by the terminal (the `[` and `]` shortcuts move it too). Without a live quote the chart is
 * not drawn as if it were live: STALE and UNAVAILABLE replace it with a message, CLOSED shows the closed candles and says the
 * forming candle is not updating.
 */
export function ChartPanel(props: {
  instrument: InstrumentItem;
  quote: QuoteItem;
  interval: CandleInterval;
  onIntervalChange: (i: CandleInterval) => void;
  /** S2b: the user's own trading in this instrument, all from the server. */
  trades: ChartTrades;
  position: PortfolioPosition | null;
  portfolioAt: string | null;
}) {
  const { instrument, quote, interval } = props;
  const symbol = instrument.symbol;
  const uid = useId();
  const panelId = `${uid}-panel`;
  const [data, setData] = useState<Data>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [kind, setKindState] = useState<ChartKind>(() => sessionKind);
  const setKind = (k: ChartKind): void => {
    sessionKind = k;
    setKindState(k);
  };
  const [studies, setStudiesState] = useState(() => sessionStudies);
  const toggleStudy = (k: 'volume' | 'ema'): void => {
    sessionStudies = { ...sessionStudies, [k]: !sessionStudies[k] };
    setStudiesState(sessionStudies);
  };
  // the server renders "on"; the saved choice is read once in the browser
  const [tradesOn, setTradesOn] = useState(true);
  useEffect(() => setTradesOn(loadTradesShown(browserStorageOrNull())), []);
  const toggleTrades = (): void => {
    setTradesOn(!tradesOn);
    saveTradesShown(browserStorageOrNull(), !tradesOn);
  };
  const { position, trades } = props;
  const tick = instrument.tickSize;
  const orderLines = useMemo(() => limitLines(trades.openOrders, tick), [trades.openOrders, tick]);
  const markers = useMemo(
    () => (tradesOn ? toMarkers(trades.fills, tick) : []),
    [tradesOn, trades.fills, tick],
  );
  const lines = useMemo(
    () => (tradesOn ? [...(position === null ? [] : [positionLine(position)]), ...orderLines] : []),
    [tradesOn, position, orderLines],
  );
  const [pinned, setPinned] = useState<number | null>(null); // a tapped candle (touch screens have no hover)
  const live = LIVE.has(quote.freshness);
  const drawable = live || quote.freshness === 'CLOSED';

  // ONE request per interval switch (and per retry)
  useEffect(() => {
    if (!drawable) return undefined;
    const controller = new AbortController();
    setData({ kind: 'loading' });
    setHover(null);
    setPinned(null);
    void clientGet(
      `/v1/market/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${String(FIRST_LIMIT)}`,
      CandlesResponse,
      controller.signal,
    ).then((r) => {
      if (controller.signal.aborted) return;
      if (r.ok)
        setData({
          kind: 'ready',
          items: r.data.candles,
          synthetic: r.data.synthetic,
          source: r.data.source,
        });
      else if (r.kind === 'not_found') setData({ kind: 'unavailable' });
      else setData({ kind: 'error' });
    });
    return () => controller.abort();
    // drawable is deliberately not a dependency: a quote that flips between live and closed must not refetch the history
  }, [symbol, interval, attempt]);

  // the bounded refresh of the forming candle (live quotes only, tab visible, one request in flight)
  const ready = data.kind === 'ready';
  useEffect(() => {
    if (!ready || !live) return undefined;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inflight = false;
    let controller: AbortController | undefined;
    async function cycle(): Promise<void> {
      if (inflight || cancelled) return;
      inflight = true;
      controller = new AbortController();
      const r = await clientGet(
        `/v1/market/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=2`,
        CandlesResponse,
        controller.signal,
      );
      inflight = false;
      if (cancelled) return;
      if (r.ok)
        setData((d) =>
          d.kind === 'ready' ? { ...d, items: mergeCandles(d.items, r.data.candles) } : d,
        );
      schedule();
    }
    function schedule(): void {
      if (cancelled || document.hidden) return;
      clearTimeout(timer);
      timer = setTimeout(() => void cycle(), REFRESH_MS);
    }
    const onVisibility = (): void => {
      if (document.hidden) {
        clearTimeout(timer);
        timer = undefined;
      } else void cycle();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ready, live, symbol, interval]);

  const series = useMemo(() => (data.kind === 'ready' ? toPlotSeries(data.items) : null), [data]);
  const items = data.kind === 'ready' ? data.items : [];
  const lastCandle = items[items.length - 1];
  const at = hover ?? pinned;
  const shown = at !== null && series !== null ? (series.byTime.get(at) ?? lastCandle) : lastCandle;
  const lastPrice = lastCandle?.c ?? quote.last;
  const summary = `${kind === 'area' ? 'Area chart of closing prices' : kind === 'line' ? 'Line chart of closing prices' : 'Candlestick chart'} of ${symbol}, ${interval} candles, simulated data${
    lastPrice === undefined ? '' : `, last price ${formatPrice(lastPrice)}`
  }`;

  // the interval dropdown: closes on Escape or a click outside
  const [ivOpen, setIvOpen] = useState(false);
  const ivRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!ivOpen) return;
    const away = (e: MouseEvent) => {
      if (ivRef.current !== null && !ivRef.current.contains(e.target as Node)) setIvOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [ivOpen]);

  return (
    <div
      data-testid="chart-panel"
      data-interval={interval}
      className="flex min-h-0 flex-1 flex-col"
    >
      {position === null ? null : (
        <PositionStrip position={position} generatedAt={props.portfolioAt ?? ''} />
      )}
      <FillList symbol={symbol} fills={trades.fills} tickSize={tick} />
      <div className="term-toolbar">
        <div
          ref={ivRef}
          data-testid="interval-tabs"
          className="iv-wrap"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIvOpen(false);
          }}
        >
          <button
            type="button"
            data-testid="interval-button"
            aria-haspopup="listbox"
            aria-expanded={ivOpen}
            aria-label={`Candle interval: ${interval}`}
            onClick={() => setIvOpen((o) => !o)}
            className="term-tool"
          >
            {interval} <span aria-hidden="true">▾</span>
          </button>
          {ivOpen ? (
            <div role="listbox" aria-label="Candle interval" className="iv-menu">
              {IV_GROUPS.map(([group, items]) => (
                <div key={group}>
                  <div className="iv-group" aria-hidden="true">
                    {group}
                  </div>
                  {items.map(([iv, label]) => (
                    <button
                      key={iv}
                      type="button"
                      role="option"
                      id={`${uid}-tab-${iv}`}
                      data-testid={`interval-${iv}`}
                      aria-selected={iv === interval}
                      onClick={() => {
                        props.onIntervalChange(iv);
                        setIvOpen(false);
                      }}
                      className="iv-opt"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <span aria-hidden="true" className="term-sep" />
        <div role="group" aria-label="Chart style" className="flex" data-testid="chart-kind">
          {(['candles', 'line', 'area'] as const).map((k) => (
            <button
              key={k}
              type="button"
              data-testid={`chart-kind-${k}`}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className="term-tool"
            >
              {KIND_LABELS[k]}
            </button>
          ))}
        </div>
        <span aria-hidden="true" className="term-sep" />
        <div role="group" aria-label="Chart studies" className="flex">
          <button
            type="button"
            data-testid="chart-vol"
            aria-pressed={studies.volume}
            onClick={() => toggleStudy('volume')}
            className="term-tool"
          >
            VOL
          </button>
          <button
            type="button"
            data-testid="chart-ema"
            aria-pressed={studies.ema}
            onClick={() => toggleStudy('ema')}
            className="term-tool"
          >
            EMA 20
          </button>
          <button
            type="button"
            data-testid="chart-trades"
            aria-pressed={tradesOn}
            title="Show your fills, position and open orders on the chart"
            onClick={toggleTrades}
            className="term-tool"
          >
            Trades
          </button>
        </div>
        <span className="ml-auto whitespace-nowrap text-[length:var(--fs-label)] text-text-2 max-[1359px]:hidden">
          SIM CANDLES
        </span>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${interval}`}
        tabIndex={-1}
        className="term-plot px-1"
      >
        {!drawable ? (
          <div
            role="status"
            data-testid="chart-unavailable"
            className="term-canvas flex items-center justify-center px-6 text-center text-[length:var(--fs-body)] text-text-1"
          >
            {quote.freshness === 'STALE'
              ? 'Chart unavailable: quote is stale.'
              : 'Chart unavailable: no quote right now.'}
          </div>
        ) : data.kind === 'loading' ? (
          <div className="pt-[26px]">
            <ChartSkeleton />
          </div>
        ) : data.kind === 'unavailable' ? (
          <div
            role="status"
            data-testid="chart-no-candles"
            className="term-canvas flex items-center justify-center px-6 text-center text-[length:var(--fs-body)] text-text-1"
          >
            No candles are available for this instrument.
          </div>
        ) : data.kind === 'error' ? (
          <div
            data-testid="chart-error"
            className="term-canvas flex flex-col items-center justify-center gap-3 px-6"
          >
            <Alert kind="info">The chart could not be loaded.</Alert>
            <button
              type="button"
              data-testid="chart-retry"
              onClick={() => setAttempt((n) => n + 1)}
              className={secondaryButtonClass}
            >
              Try again
            </button>
          </div>
        ) : (
          <div role="group" aria-label={summary} data-testid="chart-ready">
            {quote.freshness === 'CLOSED' ? (
              <p
                role="status"
                data-testid="chart-closed-note"
                className="py-1 text-[length:var(--fs-body)] text-text-1"
              >
                The market is closed: these are the closed candles, the forming candle is not
                updating.
              </p>
            ) : null}
            <div className="min-h-[26px] px-1 py-1">
              <Legend candle={shown} forming={shown !== undefined && shown.closed === false} />
            </div>
            {series === null ? null : (
              <PriceChart
                series={series}
                dataKey={`${symbol}|${interval}`}
                tickSize={instrument.tickSize}
                showVolume={studies.volume}
                showEma={studies.ema}
                kind={kind}
                tone={quote.change?.startsWith('-') === true ? 'down' : 'up'}
                onHover={setHover}
                onSelect={setPinned}
                interval={interval}
                markers={markers}
                lines={lines}
              />
            )}
            <div className="sr-only">
              <table data-testid="chart-a11y-table">
                <caption>
                  Latest {String(A11Y_ROWS)} {interval} candles of {symbol} (simulated data), newest
                  first
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Open time</th>
                    <th scope="col">Open</th>
                    <th scope="col">High</th>
                    <th scope="col">Low</th>
                    <th scope="col">Close</th>
                    <th scope="col">Volume</th>
                  </tr>
                </thead>
                <tbody>
                  {items
                    .slice(-A11Y_ROWS)
                    .reverse()
                    .map((c) => (
                      <tr key={c.t}>
                        <th scope="row">{formatUtc(c.t)}</th>
                        <td>{c.o}</td>
                        <td>{c.h}</td>
                        <td>{c.l}</td>
                        <td>{c.c}</td>
                        <td>{c.v}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      {tradesOn ? <OrderLegend lines={orderLines} /> : null}
      <p
        className="border-t border-line px-2 py-1 text-[length:var(--fs-label)] leading-4 text-text-2"
        data-testid="chart-footer"
      >
        Candles are simulated and deterministic. The forming candle updates live; closed candles
        never change.{' '}
        <span data-testid="chart-axis-note">
          Axis labels are rounded; exact prices in the legend.
        </span>{' '}
        <a
          href="https://www.tradingview.com/"
          data-testid="chart-attribution"
          target="_blank"
          rel="noopener noreferrer"
        >
          Charts by TradingView
        </a>
      </p>
    </div>
  );
}
