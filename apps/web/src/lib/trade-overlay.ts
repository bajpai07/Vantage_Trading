// S2b (D-129): what the chart says about the user's own trades. Strings in, strings out: every figure is the server's decimal
// string, only formatted. Nothing here converts, adds or compares amounts as numbers; where the chart needs a number to place
// a line or a marker, price-chart.tsx takes it from lib/chart-data.ts.
import type { ExecutionItem, OrderResponse, PortfolioPosition } from '@vantage/contracts';
import {
  DASH,
  direction,
  formatMoney,
  formatPrice,
  formatQty,
  formatSigned,
  splitDecimal,
} from './money';

export type Tone = 'gain' | 'loss' | 'flat' | 'none';

export interface TradeMarker {
  readonly id: string;
  readonly side: 'BUY' | 'SELL';
  /** The exact fill price string (for placing the marker) and the fill instant. */
  readonly price: string;
  readonly at: string;
  readonly label: string;
}

export interface TradeLine {
  readonly id: string;
  readonly kind: 'position' | 'limit';
  readonly price: string;
  readonly label: string;
  readonly tone: Tone;
  /** What the legend under the strip adds (the reserve of an open order). */
  readonly detail: string | null;
}

/** Pads a price to the instrument's tick decimals with zeros ("89900" with tick "0.01" is "89900.00"). Never cuts a digit. */
export function padToTick(price: string, tickSize: string): string {
  const p = splitDecimal(price);
  const places = splitDecimal(tickSize)?.frac.length ?? 0;
  if (p === null || p.frac.length >= places) return price;
  return `${p.negative ? '-' : ''}${p.int}.${p.frac.padEnd(places, '0')}`;
}

const priceText = (price: string, tickSize: string): string =>
  formatPrice(padToTick(price, tickSize));

export const markerLabel = (f: Pick<ExecutionItem, 'qty' | 'price'>, tickSize: string): string =>
  `${formatQty(f.qty)} @ ${priceText(f.price, tickSize)}`;

export function toMarkers(fills: readonly ExecutionItem[], tickSize: string): TradeMarker[] {
  return fills.map((f) => ({
    id: f.id,
    side: f.side,
    price: f.price,
    at: f.executedAt,
    label: markerLabel(f, tickSize),
  }));
}

/** "+1.20 (+0.40%)", or a dash when the server has no figure. */
export function pnlText(pnl: string | null, pct: string | null | undefined): string {
  if (pnl === null) return DASH;
  const percent = pct === null || pct === undefined ? '' : ` (${formatSigned(pct)}%)`;
  return `${formatSigned(pnl)}${percent}`;
}

export function pnlTone(pnl: string | null): Tone {
  if (pnl === null) return 'none';
  const d = direction(pnl);
  return d === 'up' ? 'gain' : d === 'down' ? 'loss' : 'flat';
}

export function positionLine(p: PortfolioPosition): TradeLine {
  return {
    id: 'position',
    kind: 'position',
    price: p.avgCost,
    label: `LONG ${formatQty(p.qty)}  P&L ${pnlText(p.unrealisedPnl, p.unrealisedPct)}`,
    tone: pnlTone(p.unrealisedPnl),
    detail: null,
  };
}

export function limitLines(orders: readonly OrderResponse[], tickSize: string): TradeLine[] {
  return orders.flatMap((o) =>
    o.status !== 'ACCEPTED' || o.limitPrice === null
      ? []
      : [
          {
            id: o.id,
            kind: 'limit' as const,
            price: o.limitPrice,
            label: `LIMIT ${o.side} ${formatQty(o.qty)} @ ${priceText(o.limitPrice, tickSize)}`,
            tone: 'flat' as const,
            detail:
              o.side === 'BUY'
                ? `reserved $${formatMoney(o.reservedUsd)}`
                : `reserves ${formatQty(o.qty)} ${o.symbol}`,
          },
        ],
  );
}

export const TRADES_KEY = 'vantage.chart.trades.v1';

export function loadTradesShown(storage: { getItem(k: string): string | null } | null): boolean {
  try {
    return storage?.getItem(TRADES_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveTradesShown(
  storage: { setItem(k: string, v: string): void } | null,
  shown: boolean,
): void {
  try {
    storage?.setItem(TRADES_KEY, shown ? 'on' : 'off');
  } catch {
    // storage is blocked: the choice still holds on this page
  }
}
