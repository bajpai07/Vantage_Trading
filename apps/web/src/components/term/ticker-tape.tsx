// The ticker tape: the watchlist's symbols with the last price and the day change, from the SAME single quotes request as
// the watchlist. A symbol without a price shows the dash.
import type { QuoteItem } from '@vantage/contracts';
import { changeView } from '../../lib/change';
import { DASH, formatPrice } from '../../lib/money';

export function TickerTape({
  symbols,
  quotes,
}: {
  symbols: readonly string[];
  quotes: Readonly<Record<string, QuoteItem>>;
}) {
  return (
    <div className="term-tape" data-testid="ticker-tape" role="group" aria-label="Market ticker">
      {symbols.map((symbol) => {
        const q = quotes[symbol];
        const c = q === undefined ? null : changeView(q);
        return (
          <span key={symbol} data-testid="tape-item" className="flex gap-1.5">
            <span className="text-accent">{symbol}</span>
            <span className="text-text-0">
              {q?.last === undefined ? DASH : formatPrice(q.last)}
            </span>
            <span
              className={
                c?.direction === 'up'
                  ? 'text-up'
                  : c?.direction === 'down'
                    ? 'text-down'
                    : 'text-text-2'
              }
            >
              {c === null ? DASH : c.pctText}
            </span>
          </span>
        );
      })}
    </div>
  );
}
