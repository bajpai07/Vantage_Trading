// S2b: the position strip under the instrument header, and the same facts about fills and open orders as text for screen
// readers (the chart canvas cannot be read). Server strings only.
import type { ExecutionItem, PortfolioPosition } from '@vantage/contracts';
import { formatUtcShort, formatUtcTime } from '../lib/format';
import { DASH, formatMoney, formatPrice, formatQty } from '../lib/money';
import { markerLabel, pnlText, pnlTone } from '../lib/trade-overlay';
import type { TradeLine } from '../lib/trade-overlay';

const TONE_CLASS = { gain: 'text-up', loss: 'text-down', flat: 'text-accent', none: 'text-text-2' };
const SR_FILLS = 10;

function Figure({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5 whitespace-nowrap">
      <dt className="text-text-2">{label}</dt>
      <dd className="num text-text-0" data-testid={id}>
        {children}
      </dd>
    </div>
  );
}

export function PositionStrip({
  position,
  generatedAt,
}: {
  position: PortfolioPosition;
  /** When the server answered; used when the position has no priced quote. */
  generatedAt: string;
}) {
  return (
    <dl
      aria-label={`Your simulated position in ${position.symbol}`}
      data-testid="position-strip"
      tabIndex={0}
      className="term-strip flex flex-none flex-wrap gap-x-4 border-b border-line-soft px-2 py-0.5 text-[length:var(--fs-label)]"
    >
      <Figure label="Qty" id="strip-qty">
        {formatQty(position.qty)}
      </Figure>
      <Figure label="Avg cost" id="strip-avg">
        {formatPrice(position.avgCost)}
      </Figure>
      <Figure label="Mkt value" id="strip-value">
        {position.marketValue === null ? DASH : formatMoney(position.marketValue)}
      </Figure>
      <Figure label="Unrealised P&L" id="strip-pnl">
        <span className={TONE_CLASS[pnlTone(position.unrealisedPnl)]}>
          {pnlText(position.unrealisedPnl, position.unrealisedPct)}
        </span>
      </Figure>
      <Figure label="As of" id="strip-asof">
        {formatUtcTime(position.quote.asOf ?? generatedAt)} UTC
      </Figure>
    </dl>
  );
}

/** The open limit orders drawn on the chart, with what each one holds back. */
export function OrderLegend({ lines }: { lines: readonly TradeLine[] }) {
  if (lines.length === 0) return null;
  return (
    <ul
      aria-label="Open limit orders (simulated)"
      data-testid="chart-order-legend"
      className="num flex flex-none flex-wrap gap-x-4 px-2 py-0.5 text-[length:var(--fs-label)] text-text-2"
    >
      {lines.map((l) => (
        <li key={l.id}>
          <span className="text-accent">{l.label}</span> · {l.detail}
        </li>
      ))}
    </ul>
  );
}

export function FillList({
  symbol,
  fills,
  tickSize,
}: {
  symbol: string;
  fills: readonly ExecutionItem[];
  tickSize: string;
}) {
  return (
    <div className="sr-only" data-testid="chart-fill-list">
      <p>
        Recent simulated fills of {symbol}, newest first{fills.length === 0 ? ': none.' : ':'}
      </p>
      <ul>
        {fills.slice(0, SR_FILLS).map((f) => (
          <li key={f.id}>
            {f.side} {markerLabel(f, tickSize)}, {formatUtcShort(f.executedAt)}
          </li>
        ))}
      </ul>
    </div>
  );
}
