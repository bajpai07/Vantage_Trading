'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import type { QuoteItem } from '@vantage/contracts';
import { freshnessView } from '../lib/freshness';
import { DASH, formatPrice } from '../lib/money';
import type { useWatchlist } from '../lib/use-watchlist';
import { useInstrumentNames } from '../lib/use-instrument-names';
import type { WatchlistQuotes } from '../lib/use-watchlist-quotes';
import { changeView } from '../lib/change';
import { FlashPrice } from './flash-price';
import { PlusIcon } from './icons';
import { Alert } from './ui';

const DOT: Record<ReturnType<typeof freshnessView>['tone'], string> = {
  up: 'bg-up',
  warn: 'bg-warn',
  stale: 'bg-stale',
  muted: 'bg-text-2',
  down: 'bg-down',
};

/** The freshness dot with a text alternative (a dot alone would be colour only). */
function FreshnessDot({ state }: { state: QuoteItem['freshness'] }) {
  const v = freshnessView(state);
  return (
    <span
      data-testid="watch-dot"
      data-state={state}
      title={v.description}
      className={`inline-block size-2 shrink-0 rounded-full ${DOT[v.tone]}`}
    >
      <span className="sr-only">{v.label}</span>
    </span>
  );
}

function Star({
  symbol,
  on,
  disabled,
  onToggle,
  className = '',
}: {
  symbol: string;
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      data-testid="watch-star"
      data-symbol={symbol}
      aria-pressed={on}
      disabled={disabled === true && !on}
      aria-label={on ? `Remove ${symbol} from your watchlist` : `Add ${symbol} to your watchlist`}
      onClick={onToggle}
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md text-[15px] hover:bg-bg-3 disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'text-warn' : 'text-text-2'} ${className}`}
    >
      <span aria-hidden="true">{on ? '★' : '☆'}</span>
    </button>
  );
}

/**
 * The watchlist rail (D-104). Rows come from ONE quotes request for the whole list; the selected row is the current route
 * (aria-current), every row is a link (Tab, j/k and Enter navigate), stars add and remove. The list is saved in this browser
 * only and says so. At 1024 to 1279 px only the symbol and the freshness dot are shown.
 */
export function WatchlistRail({
  current,
  currentName,
  quotes: q,
  watchlist,
  full = false,
  onSelect,
}: {
  /** Show names, prices and stars at every width (the phone drawer). */
  full?: boolean;
  /** A row was chosen (the phone drawer closes). */
  onSelect?: () => void;
  current: string;
  currentName: string;
  /** The one quotes poll of the page (it also feeds the ticker tape). */
  quotes: WatchlistQuotes;
  watchlist: ReturnType<typeof useWatchlist>;
}) {
  const { state, loaded, saved, full: full_, toggle, forget } = watchlist;
  const serverNames = useInstrumentNames(state.symbols, loaded);

  // the feed does not know these: drop them from the saved list
  useEffect(() => {
    if (q.unknown.length > 0) forget(q.unknown);
  }, [q.unknown, forget]);

  const COL = [
    '',
    'w-[80px] text-right',
    'watch-chg w-[62px] text-right text-[length:var(--fs-label)]',
    'w-[50px] shrink-0 text-right text-[length:var(--fs-label)]',
  ] as const;
  return (
    <div data-testid="watchlist" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1 border-b border-line pl-2 pr-1 text-[length:var(--fs-label)] uppercase tracking-[0.06em] text-text-2">
        <span className="flex-1" aria-hidden="true">
          Sym
        </span>
        <span className={COL[1]} aria-hidden="true">
          Last
        </span>
        <span className={COL[2]} aria-hidden="true">
          Chg
        </span>
        <span className={COL[3]} aria-hidden="true">
          %
        </span>
        <button
          type="button"
          aria-label="Add a symbol: search"
          title="Add a symbol"
          data-testid="watch-add"
          onClick={() =>
            document.querySelector<HTMLInputElement>('[data-testid="search-input"]')?.focus()
          }
          className="inline-flex size-6 items-center justify-center text-text-2 hover:bg-bg-3 hover:text-text-0"
        >
          <PlusIcon size={12} />
        </button>
      </div>
      <div className="pn-body">
        {!loaded ? (
          <ul aria-hidden="true" data-testid="watch-skeleton">
            {state.symbols.map((s) => (
              <li key={s} className={full === true ? 'h-12 p-0.5' : 'h-6 p-px'}>
                <div className="skeleton h-full" />
              </li>
            ))}
          </ul>
        ) : state.symbols.length === 0 ? (
          <p className="px-2 py-2 text-text-2" data-testid="watch-empty">
            Your watchlist is empty. Use the star next to a symbol to add it.
          </p>
        ) : (
          <ul role="list" aria-label="Watchlist symbols" data-testid="watch-list">
            {state.symbols.map((symbol) => {
              const quote = q.quotes[symbol];
              const selected = symbol === current;
              const name = serverNames[symbol] ?? (selected ? currentName : undefined);
              const c = quote === undefined ? null : changeView(quote);
              const tone =
                c?.direction === 'up'
                  ? 'text-up'
                  : c?.direction === 'down'
                    ? 'text-down'
                    : 'text-text-2';
              return (
                <li
                  key={symbol}
                  data-testid="watch-row"
                  data-symbol={symbol}
                  data-selected={selected ? 'true' : 'false'}
                  className={`group flex items-center border-b border-line-soft pr-1 ${selected ? 'bg-bg-3 shadow-[inset_2px_0_0_var(--accent)]' : 'hover:bg-bg-2'}`}
                >
                  <Link
                    href={`/instruments/${encodeURIComponent(symbol)}`}
                    aria-current={selected ? 'page' : undefined}
                    data-testid="watch-link"
                    title={name}
                    {...(onSelect === undefined ? {} : { onClick: onSelect })}
                    className={`flex min-w-0 flex-1 items-center gap-1 pl-2 text-text-0 hover:text-text-0 ${full === true ? 'min-h-12' : 'min-h-6'}`}
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-1">
                      <span className={`truncate ${selected ? 'text-accent' : 'text-text-0'}`}>
                        {symbol}
                      </span>
                      {quote === undefined ? null : <FreshnessDot state={quote.freshness} />}
                      {name === undefined ? null : (
                        <span
                          className={
                            full === true
                              ? 'truncate text-[length:var(--fs-label)] text-text-2'
                              : 'sr-only'
                          }
                        >
                          {name}
                        </span>
                      )}
                    </span>
                    {quote === undefined || c === null ? (
                      <span
                        className="text-text-2"
                        data-testid="watch-price"
                        aria-label={q.loading ? 'loading' : 'no price'}
                      >
                        {q.loading ? '…' : DASH}
                      </span>
                    ) : (
                      <>
                        <FlashPrice
                          value={quote.last}
                          testId="watch-price"
                          className={`whitespace-nowrap ${COL[1]}`}
                          text={quote.last === undefined ? DASH : formatPrice(quote.last)}
                        />
                        <span
                          data-testid="watch-change"
                          data-direction={c.direction}
                          title={c.basisTitle ?? undefined}
                          className="contents"
                        >
                          <span
                            className={`whitespace-nowrap ${tone} ${full === true ? 'sr-only' : COL[2]}`}
                          >
                            {c.changeText}
                          </span>
                          <span className={`whitespace-nowrap ${tone} ${COL[3]}`}>{c.pctText}</span>
                        </span>
                      </>
                    )}
                  </Link>
                  <Star
                    symbol={symbol}
                    on
                    onToggle={() => toggle(symbol)}
                    className={
                      full === true
                        ? '!size-11'
                        : '!size-6 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100'
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {q.failed ? (
        <div className="px-3 pt-2 xl:px-4" data-testid="watch-failed">
          <Alert kind="info">Watchlist prices could not be refreshed. Retrying.</Alert>
        </div>
      ) : null}
      {loaded && !state.symbols.includes(current) ? (
        <div className="px-2 py-1" data-testid="watch-add-current">
          <button
            type="button"
            disabled={full_}
            onClick={() => toggle(current)}
            className="min-h-6 w-full border border-line-strong px-2 text-left text-[length:var(--fs-label)] text-text-1 hover:bg-bg-3 disabled:opacity-50"
          >
            <span aria-hidden="true">☆ </span>Add {current} to your watchlist
          </button>
          {full_ ? (
            <p className="mt-1 text-[length:var(--fs-label)] text-text-2">
              The watchlist is full (50 symbols).
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-x-2 border-t border-line px-2 py-0.5 text-[length:var(--fs-label)] leading-4 text-text-2">
        <p>
          {Object.values(q.quotes).every((x) => x.source === 'SIM' || x.source === 'FIXTURE')
            ? 'All prices are simulated. No real orders.'
            : 'Each instrument names its price source. No real orders.'}
        </p>
        <p data-testid="watch-saved-note">
          {saved ? 'Saved in this browser' : 'Not saved (browser storage is blocked)'}
        </p>
      </div>
    </div>
  );
}

export { Star as WatchStar };
