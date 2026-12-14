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
  const items = (copy: boolean) =>
    symbols.map((symbol) => {
      const q = quotes[symbol];
      const c = q === undefined ? null : changeView(q);
      return (
        <span key={symbol} data-testid={copy ? undefined : 'tape-item'} className="term-tape-item">
          <span className="text-accent">{symbol}</span>
          <span className="text-text-0">{q?.last === undefined ? DASH : formatPrice(q.last)}</span>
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
    });
  // Two identical sets make a seamless loop (the second is hidden from assistive technology and, without motion, from sight).
  // With reduced motion the strip is an ordinary sideways scroller that snaps to whole items.
  return (
    <div
      className="term-tape"
      data-testid="ticker-tape"
      role="group"
      aria-label="Market ticker"
      tabIndex={0}
    >
      <div className="term-tape-track">
        <div className="term-tape-set">{items(false)}</div>
        <div className="term-tape-set term-tape-copy" aria-hidden="true">
          {items(true)}
        </div>
      </div>
    </div>
  );
}
