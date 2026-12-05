'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { QuotesResponse, SearchResponse } from '@vantage/contracts';
import type { InstrumentItem, QuoteItem } from '@vantage/contracts';
import { clientGet } from '../lib/client-api';
import { commandHint, parseCommand } from '../lib/command';
import { SHORTCUT_EVENT } from '../lib/shortcut-events';
import type { ShortcutEvent } from '../lib/shortcut-events';
import { describeFailure } from '../lib/errors';
import { ASSET_CLASS_LABELS, statusView } from '../lib/market';
import { ChangeCell } from './change-cell';

const DEBOUNCE_MS = 250;

type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'results'; items: readonly InstrumentItem[] }
  | { kind: 'empty'; query: string }
  | { kind: 'error'; message: string };

/**
 * The command line (DESIGN_SYSTEM section 6/8, M13 S4): `/` or Ctrl+K focuses it, typing searches (debounced, the newest
 * answer wins), ArrowUp/ArrowDown move through the results, Enter opens one, Escape closes. A text that starts with `/`
 * is a command; what cannot be done is said under the line, never in an alert. "No results" is a normal answer and is
 * worded as one, never as an error. Implements the ARIA combobox pattern (listbox + aria-activedescendant).
 */
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const [error, setError] = useState<string | null>(null);
  const resultsFor = useRef('');
  const uid = useId();
  const listId = `${uid}-list`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // the day change of the results, from /v1/quotes (one request per search; a failure just leaves it out)
  const [quotes, setQuotes] = useState<Readonly<Record<string, QuoteItem>>>({});
  const latest = useRef(0); // only the newest request may update the screen

  // the shell's key handler asks for the command line. A layout effect: listening as soon as the header is on screen
  useLayoutEffect(() => {
    const heard = (e: Event): void => {
      if ((e as ShortcutEvent).detail.type !== 'command') return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener(SHORTCUT_EVENT, heard);
    return () => window.removeEventListener(SHORTCUT_EVENT, heard);
  }, []);

  const run = useCallback(async (q: string): Promise<void> => {
    const id = (latest.current += 1);
    setState({ kind: 'loading' });
    const r = await clientGet(`/v1/instruments/search?q=${encodeURIComponent(q)}`, SearchResponse);
    if (id !== latest.current) return; // a newer search has started
    if (r.ok) {
      setState(
        r.data.results.length === 0
          ? { kind: 'empty', query: q }
          : { kind: 'results', items: r.data.results },
      );
      resultsFor.current = q;
      setActive(0);
      setQuotes({});
      void (async () => {
        const symbols = r.data.results.map((x) => x.symbol).join(',');
        if (symbols === '') return;
        const qr = await clientGet(
          `/v1/quotes?symbols=${encodeURIComponent(symbols)}`,
          QuotesResponse,
        );
        if (id !== latest.current || !qr.ok) return;
        setQuotes(Object.fromEntries(qr.data.quotes.map((x) => [x.symbol, x])));
      })();
    } else {
      setState({ kind: 'error', message: describeFailure(r, 'load').message });
    }
  }, []);

  // debounce: search 250 ms after the last keystroke
  useEffect(() => {
    const q = query.trim();
    if (q === '' || q.startsWith('/')) {
      latest.current += 1; // drop any search in flight
      setState({ kind: 'idle' });
      return;
    }
    const t = setTimeout(() => void run(q), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query, run]);

  const items = state.kind === 'results' ? state.items : [];
  const leave = (href: string): void => {
    setOpen(false);
    setQuery('');
    setError(null);
    inputRef.current?.blur();
    router.push(href);
  };
  const go = (item: InstrumentItem): void =>
    leave(`/instruments/${encodeURIComponent(item.symbol)}`);

  /** Enter and GO. A symbol typed faster than the debounce is searched at once. */
  async function submit(): Promise<void> {
    const command = parseCommand(query, pathname);
    if (command.type === 'empty') return inputRef.current?.focus();
    if (command.type === 'goto') return leave(command.href);
    if (command.type === 'error') return setError(command.message);
    const q = command.query;
    const highlighted = items[active];
    if (open && highlighted !== undefined && resultsFor.current === q) return go(highlighted);
    const r = await clientGet(`/v1/instruments/search?q=${encodeURIComponent(q)}`, SearchResponse);
    if (inputRef.current?.value.trim() !== q) return; // the text has changed since
    if (!r.ok) return setError('Search is unavailable right now.');
    const item = r.data.results.find((x) => x.symbol === q.toUpperCase()) ?? r.data.results[0];
    if (item === undefined)
      return setError(`No symbol or command matches “${q}”.${commandHint(q)}`);
    go(item);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (items.length === 0 ? 0 : (a + 1) % items.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (items.length === 0 ? 0 : (a - 1 + items.length) % items.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void submit();
    } else if (e.key === 'Escape') {
      if (open || query !== '') e.preventDefault();
      setOpen(false);
      setError(null);
      if (query === '') inputRef.current?.blur();
      else setQuery('');
    }
  }

  const showPanel = error === null && open && query.trim() !== '' && state.kind !== 'idle';
  const activeId =
    state.kind === 'results' && items[active] !== undefined
      ? `${uid}-opt-${String(active)}`
      : undefined;

  return (
    <div className="relative w-full md:max-w-sm" data-testid="search">
      <label htmlFor={`${uid}-input`} className="sr-only">
        Search stocks, ETFs and crypto
      </label>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-2"
      >
        &gt;
      </span>
      <input
        ref={inputRef}
        id={`${uid}-input`}
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
        spellCheck={false}
        maxLength={40}
        placeholder="Search symbols"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setError(null);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={(e) => {
          // keep the panel open while a result is being clicked
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) setOpen(false);
        }}
        onKeyDown={onKeyDown}
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : `${uid}-error`}
        className="block h-11 w-full border border-accent bg-bg-0 pl-6 pr-11 text-[16px] font-medium text-accent placeholder:text-text-3 md:h-6 md:text-[12px]"
        data-testid="search-input"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Go"
        data-testid="command-go"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => void submit()}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-gain px-[5px] text-[10px] font-semibold leading-[14px] text-ink max-md:px-2 max-md:py-1"
      >
        GO
      </button>
      <div aria-live="polite">
        {error === null ? null : (
          <p
            id={`${uid}-error`}
            data-testid="command-error"
            className="absolute left-0 right-0 top-full z-50 mt-1 border border-down bg-bg-1 px-2 py-1 text-[12px] text-down md:min-w-[320px]"
          >
            <span aria-hidden="true">✕ </span>
            {error}
          </p>
        )}
      </div>
      <div aria-live="polite" className="sr-only" data-testid="search-status">
        {state.kind === 'loading' ? 'Searching' : null}
        {state.kind === 'empty' ? 'No results' : null}
        {state.kind === 'results'
          ? `${String(items.length)} result${items.length === 1 ? '' : 's'}`
          : null}
        {state.kind === 'error' ? 'Search is unavailable' : null}
      </div>
      <div
        hidden={!showPanel}
        className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-auto rounded-lg border border-line-strong bg-bg-3 shadow-[var(--shadow-overlay)] md:min-w-[420px]"
      >
        {state.kind === 'loading' ? (
          <div className="px-3 py-2 text-[13px] text-text-2" data-testid="search-loading">
            Searching…
          </div>
        ) : null}
        {state.kind === 'empty' ? (
          <div className="px-3 py-2 text-[13px] text-text-1" data-testid="search-empty">
            No stocks, ETFs or crypto match “{state.query}”. Try a ticker (AAPL) or part of a name.
          </div>
        ) : null}
        {state.kind === 'error' ? (
          <div className="px-3 py-2 text-[13px] text-text-1" data-testid="search-error">
            <span className="font-medium text-down">
              <span aria-hidden="true">✕ </span>Search is unavailable right now.
            </span>{' '}
            {state.message}{' '}
            <button
              type="button"
              className="text-accent underline"
              onClick={() => void run(query.trim())}
            >
              Try again
            </button>
          </div>
        ) : null}
        <div
          id={listId}
          role="listbox"
          aria-label="Search results"
          hidden={state.kind !== 'results'}
        >
          {state.kind === 'results'
            ? state.items.map((item, i) => {
                const sv = statusView(item.status);
                return (
                  <div
                    key={item.symbol}
                    id={`${uid}-opt-${String(i)}`}
                    role="option"
                    aria-selected={i === active}
                    data-testid="search-option"
                    data-symbol={item.symbol}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(item)}
                    onMouseEnter={() => setActive(i)}
                    className={`flex cursor-pointer items-baseline gap-2 px-3 py-2 text-[13px] ${i === active ? 'bg-bg-4' : ''}`}
                  >
                    <span className="num w-16 shrink-0 font-semibold text-text-0">
                      {item.symbol}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-text-1">{item.name}</span>
                    <span className="shrink-0 text-[11px] text-text-1">
                      {item.exchange} · {ASSET_CLASS_LABELS[item.assetClass]}
                    </span>
                    {quotes[item.symbol] === undefined ||
                    quotes[item.symbol]?.freshness === 'UNAVAILABLE' ? null : (
                      <span className="shrink-0 text-[12px]" data-testid="search-change">
                        <ChangeCell
                          compact
                          change={quotes[item.symbol]?.change}
                          changePct={quotes[item.symbol]?.changePct}
                          changeBasis={quotes[item.symbol]?.changeBasis}
                        />
                      </span>
                    )}
                    {sv.tone === 'ok' ? null : (
                      <span
                        data-testid="search-status-badge"
                        className={`shrink-0 rounded-sm border px-1 text-[11px] font-medium ${sv.tone === 'down' ? 'border-down text-down' : 'border-warn text-warn'}`}
                      >
                        {sv.label}
                      </span>
                    )}
                  </div>
                );
              })
            : null}
        </div>
      </div>
    </div>
  );
}
