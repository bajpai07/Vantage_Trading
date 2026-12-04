'use client';

// The market table of the portfolio. Prices and changes come from the same one-request quotes endpoint as the watchlist
// and are shown exactly as received; the header names the source.
import Link from 'next/link';
import { MARKET_SYMBOLS } from '../lib/market-symbols';
import { DASH, formatPrice } from '../lib/money';
import { useWatchlistQuotes } from '../lib/use-watchlist-quotes';
import { ChangeCell } from './change-cell';
import { FlashPrice } from './flash-price';
import { PfPanel } from './pf-panel';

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
    <PfPanel
      n={7}
      id="markets"
      title="Markets"
      meta={source === undefined ? undefined : `${source} prices`}
      testId="market-list"
    >
      <div
        aria-hidden="true"
        className={`${COLS} border-b border-line px-2 py-0.5 text-[length:var(--fs-label)] uppercase text-text-2`}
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
                className={`${COLS} min-h-6 px-2 text-text-0 hover:bg-bg-2 hover:text-text-0 max-md:min-h-11`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="font-semibold text-accent">{symbol}</span>
                    <span className="truncate text-[length:var(--fs-label)] text-text-2">
                      {names[symbol] ?? ''}
                    </span>
                  </span>
                </span>
                <FlashPrice
                  value={quote?.last}
                  className="num justify-self-end"
                  text={quote?.last === undefined ? DASH : formatPrice(quote.last)}
                />
                <span className="justify-self-end">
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
                  className="justify-self-end border border-line-strong px-2 text-[length:var(--fs-label)] text-text-1 max-sm:hidden"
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
    </PfPanel>
  );
}
