'use client';

// The market table of the portfolio. Prices and changes come from the same one-request quotes endpoint as the watchlist
// and are shown exactly as received; the header names the source.
import Link from 'next/link';
import { MARKET_SYMBOLS } from '../lib/market-symbols';
import { DASH, formatPrice } from '../lib/money';
import { useWatchlistQuotes } from '../lib/use-watchlist-quotes';
import { Avatar } from './avatar';
import { ChangeCell } from './change-cell';
import { FlashPrice } from './flash-price';

const COLS =
  'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_130px_100px_64px]';

export function MarketList({
  pollMs,
  names,
}: {
  pollMs: number;
  /** Symbol to name, read once by the server with the page (no extra request from the browser). */
  names: Readonly<Record<string, string>>;
}) {
  const q = useWatchlistQuotes(MARKET_SYMBOLS, pollMs, true);
  const source = Object.values(q.quotes)[0]?.source;
  return (
    <section aria-labelledby="markets-title" data-testid="market-list" className="card min-w-0">
      <div className="panel-head">
        <h2 id="markets-title" className="panel-title">
          Markets
        </h2>
        {source === undefined ? null : <span className="chip">{source} prices</span>}
      </div>
      <div
        aria-hidden="true"
        className={`${COLS} border-b border-line px-4 py-2 text-[11px] text-text-3 md:px-5`}
      >
        <span>Market</span>
        <span className="text-right">Last price</span>
        <span className="text-right">Change</span>
        <span className="max-sm:hidden" />
      </div>
      <ul role="list">
        {MARKET_SYMBOLS.map((symbol) => {
          const quote = q.quotes[symbol];
          return (
            <li
              key={symbol}
              data-testid="market-row"
              data-symbol={symbol}
              className="border-b border-line-soft last:border-0"
            >
              <Link
                href={`/instruments/${encodeURIComponent(symbol)}`}
                className={`${COLS} min-h-12 px-4 py-1.5 text-text-0 transition-colors hover:bg-bg-2 hover:text-text-0 md:px-5`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar symbol={symbol} size="sm" />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold leading-4">{symbol}</span>
                    <span className="block truncate text-[11px] leading-4 text-text-3">
                      {names[symbol] ?? ''}
                    </span>
                  </span>
                </span>
                <FlashPrice
                  value={quote?.last}
                  className="num justify-self-end text-[13px] font-medium"
                  text={quote?.last === undefined ? DASH : formatPrice(quote.last)}
                />
                <span className="justify-self-end text-[12px] font-medium">
                  <ChangeCell
                    compact
                    tinted
                    change={quote?.change}
                    changePct={quote?.changePct}
                    changeBasis={quote?.changeBasis}
                  />
                </span>
                <span
                  aria-hidden="true"
                  className="justify-self-end rounded-sm border border-line-strong px-2 py-1 text-[11px] font-semibold text-text-1 max-sm:hidden"
                >
                  Trade
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {q.failed ? (
        <p className="px-5 py-2 text-[12px] text-stale">Prices could not be refreshed. Retrying.</p>
      ) : null}
    </section>
  );
}
