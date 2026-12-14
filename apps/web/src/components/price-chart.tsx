'use client';

// The candlestick chart (M9a T3, D-103). A thin imperative wrapper around TradingView's lightweight-charts:
//   * the chart is created ONCE per mount and never recreated on a price tick or an interval switch (data is replaced with
//     setData, the forming candle is moved with update); it resizes itself (the library's ResizeObserver, `autoSize`);
//   * colours are read from the design tokens (CSS variables), never written here;
//   * the library's numbers come from lib/chart-data.ts only and are used to position pixels; every text the user reads (legend,
//     last price, header) is the exact server string, looked up by candle time by the parent;
//   * the in-chart TradingView logo is off (CSP, see below); the attribution link and notice are shown elsewhere on the page.
// This file is loaded dynamically, on the instrument page only (see chart-panel.tsx).
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts';
import type {
  AutoscaleInfo,
  IChartApi,
  IPriceLine,
  ISeriesApi,
  ISeriesMarkersPluginApi,
  MouseEventParams,
  Time,
  UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CandleInterval } from '@vantage/contracts';
import {
  INTERVAL_SECONDS,
  axisLabel,
  candleTimeFor,
  decimalsOf,
  extendRange,
  plotNumber,
  toEma,
} from '../lib/chart-data';
import type { TradeLine, TradeMarker } from '../lib/trade-overlay';
import type { PlotSeries } from '../lib/chart-data';
import { formatUtcShort } from '../lib/format';
import { formatPrice } from '../lib/money';
import { PHONE_QUERY } from '../lib/use-is-phone';

const cssVar = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The volume strip is the bottom of the price pane (fractions of the pane height, as the library takes them). */
const VOLUME_MARGINS = {
  price: { top: 1 / 8, bottom: 1 / 5 },
  volume: { top: 6 / 7, bottom: 0 },
} as const;

export type ChartKind = 'area' | 'candles' | 'line';

/** The B / S badge of a fill: a fixed-size circle (never scaled by the candle width or the zoom), with a larger invisible tap area. */
const BADGE = 18;
const BADGE_HIT = 32;
const BADGE_GAP = 4;
interface Badge {
  readonly key: string;
  readonly side: 'BUY' | 'SELL';
  readonly time: number;
  readonly fills: readonly TradeMarker[];
}

const EMA_PERIOD = 20;

/** Pixels per candle on a phone, so each body stays readable at 390 px (the older ones are a swipe away). */
const PHONE_BAR_SPACING = 7;

export interface PriceChartProps {
  /** The plotted data. A new `dataKey` (symbol + interval) replaces the whole data set; otherwise only the latest candle moves. */
  readonly series: PlotSeries;
  readonly dataKey: string;
  /** The instrument's tick size string (axis precision and minimum move). */
  readonly tickSize: string;
  /** The volume strip under the price. */
  readonly showVolume: boolean;
  /** The 20 period exponential moving average of the closes. */
  readonly showEma: boolean;
  /** Candlesticks (the default, D-123) or a line of closing prices with its area: the same candles either way. */
  readonly kind: ChartKind;
  /** The colour of the area: the direction of the day change the server reports. */
  readonly tone: 'up' | 'down';
  /** The candle time under the crosshair (epoch seconds), or null when the pointer leaves the chart. */
  readonly onHover: (time: number | null) => void;
  /** A tap or click on a candle (epoch seconds), or null when the tap is on empty space. */
  readonly onSelect: (time: number | null) => void;
  /** The candle interval (how long a candle lasts, to put a fill into one). */
  readonly interval: CandleInterval;
  /** S2b: the user's own fills and lines (empty when "Trades" is off). */
  readonly markers: readonly TradeMarker[];
  readonly lines: readonly TradeLine[];
}

const TONE_VAR = { gain: '--gain', loss: '--loss', flat: '--accent', none: '--text-3' } as const;
const KINDS = ['candles', 'line', 'area'] as const;
/** Room kept to the right of the newest candle, so a fill in it shows its arrow and label. */
const MARKER_ROOM_PX = 80;

interface Handles {
  chart: IChartApi;
  candles: ISeriesApi<'Candlestick'>;
  area: ISeriesApi<'Area'>;
  line: ISeriesApi<'Line'>;
  ema: ISeriesApi<'Line'>;
  volume: ISeriesApi<'Histogram'>;
  markers: Record<ChartKind, ISeriesMarkersPluginApi<Time>>;
}

export default function PriceChart(props: PriceChartProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const handles = useRef<Handles | null>(null);
  const tip = useRef<HTMLDivElement | null>(null);
  const tipPrice = useRef<HTMLDivElement | null>(null);
  const tipTime = useRef<HTMLDivElement | null>(null);
  const extra = useRef<number[]>([]);
  const room = useRef('');
  const placedRef = useRef<Array<{ m: TradeMarker; time: number }>>([]);
  const [picked, setPicked] = useState<readonly TradeMarker[]>([]);
  const [badges, setBadges] = useState<readonly Badge[]>([]);
  const badgeBox = useRef<HTMLDivElement | null>(null);
  const badgeByKey = useRef(new Map<string, Badge>());
  const kindRef = useRef(props.kind);
  kindRef.current = props.kind;
  const reposition = useRef<() => void>(() => undefined);
  const priceLines = useRef<Array<{ series: ChartKind; line: IPriceLine }>>([]);
  const byTime = useRef(props.series.byTime);
  byTime.current = props.series.byTime;
  const shown = useRef<{ key: string; count: number } | null>(null);
  const onHover = useRef(props.onHover);
  onHover.current = props.onHover;
  const onSelect = useRef(props.onSelect);
  onSelect.current = props.onSelect;

  // created once per mount, removed on unmount
  useEffect(() => {
    const el = host.current;
    if (el === null) return undefined;
    const decimals = decimalsOf(props.tickSize);
    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: cssVar('--bg-1') },
        textColor: cssVar('--text-3'),
        fontFamily: cssVar('--font-num'),
        fontSize: 11,
        // OFF by decision (D-103 amendment): the library's logo widget injects an inline <style> element, which our nonce-only
        // style-src blocks (measured: 2 violations on, 0 off). The attribution is given in the chart footer, in the footer of every
        // page and on /third-party-notices instead.
        attributionLogo: false,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: cssVar('--chart-grid') },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: cssVar('--chart-cross'),
          style: LineStyle.Dashed,
          labelBackgroundColor: cssVar('--bg-3'),
        },
        horzLine: {
          color: cssVar('--chart-cross'),
          style: LineStyle.Dashed,
          labelBackgroundColor: cssVar('--bg-3'),
        },
      },
      // M9b: a vertical swipe that starts on the chart must scroll the PAGE; a horizontal drag pans the chart, pinch zooms it
      handleScroll: { vertTouchDrag: false },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        fixLeftEdge: true,
      },
      localization: { priceFormatter: (p: number) => axisLabel(p, decimals) },
    });
    // the library lays its canvases out in <table> elements; they hold no data, so assistive technology should skip them
    el.querySelectorAll('table').forEach((t) => t.setAttribute('role', 'presentation'));
    const priceFormat = {
      type: 'custom' as const,
      minMove: plotNumber(props.tickSize),
      formatter: (p: number) => axisLabel(p, decimals),
    };
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: cssVar('--gain'),
      downColor: cssVar('--loss'),
      wickUpColor: cssVar('--gain'),
      wickDownColor: cssVar('--loss'),
      // bodies, 1 px borders and wicks in one colour: no heavy outline
      borderVisible: true,
      borderUpColor: cssVar('--gain'),
      borderDownColor: cssVar('--loss'),
      priceLineColor: cssVar('--accent'),
      priceFormat,
    });
    const area = chart.addSeries(AreaSeries, {
      lineWidth: 2,
      crosshairMarkerRadius: 5,
      priceLineColor: cssVar('--accent'),
      priceFormat,
    });
    const line = chart.addSeries(LineSeries, {
      lineWidth: 2,
      crosshairMarkerRadius: 5,
      priceLineColor: cssVar('--accent'),
      priceFormat,
    });
    const ema = chart.addSeries(LineSeries, {
      color: cssVar('--info'),
      lineWidth: 1,
      lastValueVisible: false,
      priceLineVisible: false,
      crosshairMarkerVisible: false,
      priceFormat,
    });
    const volume = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('right').applyOptions({ scaleMargins: VOLUME_MARGINS.price });
    chart.priceScale('volume').applyOptions({ scaleMargins: VOLUME_MARGINS.volume });
    // the tooltip: the exact server strings of the candle under the pointer, placed through the CSSOM (CSP, D-109)
    const place = (p: MouseEventParams): void => {
      const box = tip.current;
      if (box === null) return;
      const candle = typeof p.time === 'number' ? byTime.current.get(p.time) : undefined;
      if (candle === undefined || p.point === undefined) {
        box.hidden = true;
        return;
      }
      if (tipPrice.current !== null) tipPrice.current.textContent = formatPrice(candle.c);
      if (tipTime.current !== null) tipTime.current.textContent = formatUtcShort(candle.t);
      box.hidden = false;
      const right = p.point.x > el.clientWidth - 170;
      box.style.setProperty(
        '--tip-x',
        `${String(right ? p.point.x - 14 - box.offsetWidth : p.point.x + 14)}px`,
      );
    };
    const move = (p: MouseEventParams): void => {
      onHover.current(typeof p.time === 'number' ? p.time : null);
      place(p);
    };
    const click = (p: MouseEventParams): void => {
      onSelect.current(typeof p.time === 'number' ? p.time : null);
      // a tap on a candle that holds fills of the user's: say what they were (quantity, price, time)
      const hits =
        typeof p.time === 'number'
          ? placedRef.current.filter((x) => x.time === p.time).map((x) => x.m)
          : [];
      setPicked(hits);
    };
    chart.subscribeCrosshairMove(move);
    chart.subscribeClick(click);
    // a long press (touch) says the same as a tap: what the fills of that candle were
    let press = 0;
    let from: { x: number; y: number } | null = null;
    const cancel = (): void => {
      if (press !== 0) window.clearTimeout(press);
      press = 0;
      from = null;
    };
    const down = (e: TouchEvent): void => {
      const t = e.touches[0];
      if (t === undefined || e.touches.length !== 1) return cancel();
      from = { x: t.clientX, y: t.clientY };
      press = window.setTimeout(() => {
        const at = from;
        press = 0;
        if (at === null) return;
        const time = chart.timeScale().coordinateToTime(at.x - el.getBoundingClientRect().left);
        setPicked(
          typeof time === 'number'
            ? placedRef.current.filter((x) => x.time === time).map((x) => x.m)
            : [],
        );
      }, 500);
    };
    const shift = (e: TouchEvent): void => {
      const t = e.touches[0];
      if (t === undefined || from === null) return;
      const dx = t.clientX - from.x;
      const dy = t.clientY - from.y;
      if (dx > 10 || dx < -10 || dy > 10 || dy < -10) cancel();
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', shift, { passive: true });
    el.addEventListener('touchend', cancel, { passive: true });
    el.addEventListener('touchcancel', cancel, { passive: true });
    // the axis also covers the trade lines and markers that are close to the candles
    const autoscaleInfoProvider = (base: () => AutoscaleInfo | null): AutoscaleInfo | null => {
      const info = base();
      if (info === null || info.priceRange === null) return info;
      return { ...info, priceRange: extendRange(info.priceRange, extra.current) };
    };
    for (const s of [candles, area, line]) s.applyOptions({ autoscaleInfoProvider });
    const markers = {
      candles: createSeriesMarkers(candles, []),
      line: createSeriesMarkers(line, []),
      area: createSeriesMarkers(area, []),
    };
    handles.current = { chart, candles, area, line, ema, volume, markers };
    // the badges sit just below the low (buy) or just above the high (sell) of their candle, inside the plot area, in CSS pixels
    reposition.current = (): void => {
      const box = badgeBox.current;
      if (box === null) return;
      const pane = chart.paneSize();
      const series =
        kindRef.current === 'candles' ? candles : kindRef.current === 'line' ? line : area;
      for (const b of box.querySelectorAll<HTMLElement>('[data-badge]')) {
        const g = badgeByKey.current.get(b.dataset['key'] ?? '');
        if (g === undefined) {
          b.hidden = true;
          continue;
        }
        const buy = g.side === 'BUY';
        const c = byTime.current.get(g.time);
        const x = chart.timeScale().timeToCoordinate(g.time as UTCTimestamp);
        const edge =
          c === undefined ? null : kindRef.current === 'candles' ? (buy ? c.l : c.h) : c.c;
        const py = edge === null ? null : series.priceToCoordinate(plotNumber(edge));
        if (x === null || py === null) {
          b.hidden = true;
          continue;
        }
        let top = buy ? py + BADGE_GAP : py - BADGE_GAP - BADGE;
        let left = x - BADGE / 2;
        if (top > pane.height - BADGE) top = pane.height - BADGE;
        if (top < 0) top = 0;
        if (left > pane.width - BADGE) left = pane.width - BADGE;
        if (left < 0) left = 0;
        b.hidden = false;
        b.style.setProperty('--bx', `${String(left - (BADGE_HIT - BADGE) / 2)}px`);
        b.style.setProperty('--by', `${String(top - (BADGE_HIT - BADGE) / 2)}px`);
      }
    };
    const follow = (): void => reposition.current();
    chart.timeScale().subscribeVisibleLogicalRangeChange(follow);
    chart.timeScale().subscribeSizeChange(follow);
    return () => {
      chart.unsubscribeCrosshairMove(move);
      chart.unsubscribeClick(click);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(follow);
      chart.timeScale().unsubscribeSizeChange(follow);
      reposition.current = () => undefined;
      cancel();
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', shift);
      el.removeEventListener('touchend', cancel);
      el.removeEventListener('touchcancel', cancel);
      chart.remove();
      handles.current = null;
      priceLines.current = [];
      room.current = '';
      shown.current = null;
    };
    // once per mount: the tick size is fixed for the life of a page (the page is keyed by symbol)
  }, []);

  useEffect(() => {
    const h = handles.current;
    if (h === null) return;
    const down = props.tone === 'down';
    h.area.applyOptions({
      visible: props.kind === 'area',
      lineColor: cssVar(down ? '--loss' : '--gain'),
      topColor: cssVar(down ? '--chart-down-top' : '--chart-up-top'),
      bottomColor: cssVar('--chart-clear'),
    });
    h.line.applyOptions({
      visible: props.kind === 'line',
      color: cssVar(down ? '--loss' : '--gain'),
    });
    h.candles.applyOptions({ visible: props.kind === 'candles' });
    h.volume.applyOptions({ visible: props.showVolume });
    h.ema.applyOptions({ visible: props.showEma });
  }, [props.kind, props.tone, props.showVolume, props.showEma]);

  // data: replace on a new key or when the number of candles changed (a new forming candle), otherwise move the latest candle
  useEffect(() => {
    const h = handles.current;
    if (h === null) return;
    const { candles, volume } = props.series;
    const last = candles[candles.length - 1];
    if (last === undefined) {
      h.candles.setData([]);
      h.area.setData([]);
      h.line.setData([]);
      h.ema.setData([]);
      h.volume.setData([]);
      shown.current = { key: props.dataKey, count: 0 };
      return;
    }
    const prev = shown.current;
    if (prev === null || prev.key !== props.dataKey || prev.count !== candles.length) {
      h.candles.setData(candles.map((c) => ({ ...c, time: c.time as UTCTimestamp })));
      h.area.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
      h.line.setData(candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
      h.ema.setData(
        toEma(candles, EMA_PERIOD).map((e) => ({ ...e, time: e.time as UTCTimestamp })),
      );
      h.volume.setData(
        volume.map((v) => ({
          time: v.time as UTCTimestamp,
          value: v.value,
          color: cssVar(v.up ? '--up-bar' : '--down-bar'),
        })),
      );
      if (prev === null || prev.key !== props.dataKey) {
        const scale = h.chart.timeScale();
        if (window.matchMedia(PHONE_QUERY).matches) {
          scale.applyOptions({ barSpacing: PHONE_BAR_SPACING });
          scale.scrollToRealTime();
        } else scale.fitContent();
      }
    } else {
      h.candles.update({ ...last, time: last.time as UTCTimestamp });
      h.area.update({ time: last.time as UTCTimestamp, value: last.close });
      h.line.update({ time: last.time as UTCTimestamp, value: last.close });
      const average = toEma(candles, EMA_PERIOD).at(-1);
      if (average !== undefined) h.ema.update({ ...average, time: average.time as UTCTimestamp });
      const lv = volume[volume.length - 1];
      if (lv !== undefined)
        h.volume.update({
          time: lv.time as UTCTimestamp,
          value: lv.value,
          color: cssVar(lv.up ? '--up-bar' : '--down-bar'),
        });
    }
    shown.current = { key: props.dataKey, count: candles.length };
  }, [props.series, props.dataKey]);

  // S2b: markers and price lines on the series that is showing. The numbers only place them; the words are the server's.
  useEffect(() => {
    const h = handles.current;
    const el = host.current;
    if (h === null || el === null) return;
    const times = props.series.candles.map((c) => c.time);
    const placed = props.markers
      .flatMap((m) => {
        const time = candleTimeFor(times, m.at, INTERVAL_SECONDS[props.interval]);
        return time === null ? [] : [{ m, time }];
      })
      .sort((a, b) => a.time - b.time);
    placedRef.current = placed;
    extra.current = [
      ...placed.map((p) => plotNumber(p.m.price)),
      ...props.lines.map((l) => plotNumber(l.price)),
    ];
    const wanted = `${props.dataKey}|${placed.length > 0 ? 'room' : ''}`;
    if (room.current !== wanted) {
      room.current = wanted;
      const scale = h.chart.timeScale();
      scale.applyOptions({ rightOffsetPixels: placed.length > 0 ? MARKER_ROOM_PX : 0 });
      if (window.matchMedia(PHONE_QUERY).matches) scale.scrollToRealTime();
      else scale.fitContent();
    }
    // the old arrow markers are gone: a fixed-size badge per candle and side is drawn over the chart instead
    for (const kind of KINDS) h.markers[kind].setMarkers([]);
    const groups = new Map<string, Badge>();
    for (const { m, time } of placed) {
      const key = `${String(time)}|${m.side}`;
      const g = groups.get(key);
      groups.set(
        key,
        g === undefined
          ? { key, side: m.side, time, fills: [m] }
          : { ...g, fills: [...g.fills, m] },
      );
    }
    badgeByKey.current = groups;
    setBadges(
      props.kind === 'candles' || props.kind === 'line' || props.kind === 'area'
        ? [...groups.values()]
        : [],
    );
    for (const p of priceLines.current) h[p.series].removePriceLine(p.line);
    priceLines.current = props.lines.map((l) => ({
      series: props.kind,
      line: h[props.kind].createPriceLine({
        price: plotNumber(l.price),
        title: l.label,
        color: cssVar(l.kind === 'limit' ? '--accent' : TONE_VAR[l.tone]),
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
      }),
    }));
    // what was handed to the library, readable by tests (a canvas cannot be queried)
    el.dataset['markers'] = JSON.stringify(placed.map(({ m }) => `${m.side} ${m.label}`));
    el.dataset['lines'] = JSON.stringify(
      props.lines.map((l) => ({ kind: l.kind, tone: l.tone, label: l.label })),
    );
  }, [props.markers, props.lines, props.kind, props.series, props.interval, props.dataKey]);

  useLayoutEffect(() => {
    reposition.current();
    const id = requestAnimationFrame(() => reposition.current());
    return () => cancelAnimationFrame(id);
  }, [badges, props.series, props.kind, props.dataKey]);

  return (
    <div className="term-chart relative">
      <div ref={host} data-testid="price-chart-canvas" className="term-canvas" />
      <div
        ref={badgeBox}
        className="chart-badges"
        aria-label="Your fills on the chart"
        role="group"
      >
        {badges.map((g) => (
          <button
            key={g.key}
            type="button"
            hidden
            data-badge
            data-testid="trade-badge"
            data-key={g.key}
            aria-label={g.fills
              .map(
                (m) => `${m.side === 'BUY' ? 'Buy' : 'Sell'} ${m.label}, ${formatUtcShort(m.at)}`,
              )
              .join('; ')}
            onClick={() => setPicked(g.fills)}
            onContextMenu={(e) => {
              e.preventDefault();
              setPicked(g.fills);
            }}
            className="chart-badge"
          >
            <span
              aria-hidden="true"
              className={`chart-badge-dot ${g.side === 'BUY' ? 'bg-buy' : 'bg-sell'}`}
            >
              {g.side === 'BUY' ? 'B' : 'S'}
              {g.fills.length > 1 ? <sup>{String(g.fills.length)}</sup> : null}
            </span>
          </button>
        ))}
      </div>
      {picked.length === 0 ? null : (
        <div
          role="status"
          data-testid="marker-detail"
          className="absolute left-2 top-2 z-10 max-w-[80%] rounded-md border border-line-strong bg-bg-2 px-2 py-1 text-[12px] text-text-0"
        >
          {picked.map((m) => (
            <div key={m.id} className="num">
              <span className={m.side === 'BUY' ? 'text-up' : 'text-down'}>
                {m.side === 'BUY' ? 'B' : 'S'}
              </span>{' '}
              {m.label} · {formatUtcShort(m.at)}
            </div>
          ))}
        </div>
      )}
      <div ref={tip} hidden data-testid="chart-tooltip" aria-hidden="true" className="chart-tip">
        <div ref={tipPrice} className="num font-semibold text-text-0" />
        <div ref={tipTime} className="num mt-0.5 text-text-3" />
      </div>
    </div>
  );
}
