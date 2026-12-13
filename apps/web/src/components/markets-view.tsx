'use client';

// The Markets screen: the same symbols as the portfolio's market list, as compact cards (a table-free list that works on a
// phone), with a filter field. A tap opens the chart; the star adds the symbol to the same browser watchlist as the terminal.
import Link from 'next/link';
import { useState } from 'react';
import { MARKET_SYMBOLS } from '../lib/market-symbols';
import { DASH, formatPrice } from '../lib/money';
import { useWatchlist } from '../lib/use-watchlist';
import { useWatchlistQuotes } from '../lib/use-watchlist-quotes';
import { ChangeCell } from './change-cell';
import { FlashPrice } from './flash-price';
import { WatchStar } from './watchlist-rail';

export function MarketsView({
  pollMs,
  names,
}: {
  pollMs: number;
  /** Symbol to name, read once by the server with the page. */
  names: Readonly<Record<string, string>>;
}) {
  const q = useWatchlistQuotes(MARKET_SYMBOLS, pollMs, true);
  const watchlist = useWatchlist();
  const [filter, setFilter] = useState('');
  const needle = filter.trim().toLowerCase();
  const shown = MARKET_SYMBOLS.filter(
    (s) =>
      needle === '' ||
      s.toLowerCase().includes(needle) ||
      (names[s] ?? '').toLowerCase().includes(needle),
  );
  return (
    <section
      aria-labelledby="markets-title"
      data-testid="markets"
      className="pf-wide flex flex-col gap-3 py-4 md:py-6"
    >
      <h1 id="markets-title" className="text-[18px] font-semibold text-text-0">
        Markets
      </h1>
      <div>
        <label htmlFor="markets-filter" className="sr-only">
          Filter markets
        </label>
        <input
          id="markets-filter"
          type="search"
          data-testid="markets-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter markets"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          className="block h-11 w-full rounded-xl border border-line-strong bg-bg-1 px-3 text-[16px] text-text-0 placeholder:text-text-3"
        />
      </div>
      <ul role="list" className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((symbol) => {
          const quote = q.quotes[symbol];
          return (
            <li
              key={symbol}
              data-testid="market-card"
              data-symbol={symbol}
              className="flex items-center gap-1 rounded-2xl border border-line bg-bg-1 pr-1"
            >
              <Link
                href={`/instruments/${encodeURIComponent(symbol)}`}
                className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 px-3 py-2 text-text-0 hover:text-text-0"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-accent">{symbol}</span>
                  <span className="block truncate text-[length:var(--fs-label)] text-text-2">
                    {names[symbol] ?? ''}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <FlashPrice
                    value={quote?.last}
                    className="num"
                    text={quote?.last === undefined ? DASH : formatPrice(quote.last)}
                  />
                  <ChangeCell
                    compact
                    tinted
                    change={quote?.change}
                    changePct={quote?.changePct}
                    changeBasis={quote?.changeBasis}
                  />
                </span>
              </Link>
              <WatchStar
                symbol={symbol}
                on={watchlist.state.symbols.includes(symbol)}
                disabled={watchlist.full}
                onToggle={() => watchlist.toggle(symbol)}
                className="!size-11"
              />
            </li>
          );
        })}
      </ul>
      {shown.length === 0 ? (
        <p className="text-text-2" data-testid="markets-empty">
          No market matches “{filter.trim()}”.
        </p>
      ) : null}
      {q.failed ? (
        <p className="text-[12px] text-stale">Prices could not be refreshed. Retrying.</p>
      ) : null}
    </section>
  );
}
