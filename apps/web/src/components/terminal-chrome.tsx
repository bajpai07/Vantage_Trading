'use client';

// The shell of every signed-in screen (M13, D-125): top bar with the command line, the function-key bar, the screen,
// and a status bar that also carries the legal footer.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { FeedInfoResponse, PortfolioResponse } from '@vantage/contracts';
import { allSimulated } from '../lib/feed-claims';
import { usePortfolioPoll } from '../lib/use-portfolio-poll';
import type { PortfolioPoll } from '../lib/use-portfolio-poll';
import { AppNav } from './app-nav';
import { Brand } from './brand';
import { DensityToggle } from './density-toggle';
import { Footer } from './footer';
import { useKeyboard } from './keyboard';
import { IstClock } from './ist-clock';
import { LogoutButton } from './logout-button';
import { SearchIcon } from './icons';
import { SearchBox } from './search-box';

const PortfolioContext = createContext<PortfolioPoll | null>(null);

/** The terminal's single portfolio poll (header Equity, bottom panel positions). */
export function usePortfolio(): PortfolioPoll {
  const p = useContext(PortfolioContext);
  if (p === null) throw new Error('usePortfolio is used outside the terminal chrome');
  return p;
}

/**
 * Phone cards: a table marked data-stack is drawn as one card per row below 768 px (CSS). The card needs each cell's column name, so
 * this copies the header text onto the cells (data-label). It reads and writes attributes only; no data is changed.
 */
function useStackedLabels(root: { current: HTMLElement | null }): void {
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const label = (): void => {
      for (const table of el.querySelectorAll<HTMLTableElement>('table[data-stack]')) {
        const heads = [...table.querySelectorAll('thead th')].map((h) => h.textContent.trim());
        for (const row of table.querySelectorAll('tbody tr')) {
          [...row.children].forEach((cell, i) => {
            const text = heads[i] ?? '';
            if (cell.getAttribute('data-label') !== text) cell.setAttribute('data-label', text);
          });
        }
      }
    };
    label();
    const observer = new MutationObserver(label);
    observer.observe(el, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [root]);
}

/** The terminal screens add the account poll to the shell; the other screens use the shell alone. */
export function TerminalChrome(props: {
  initialPortfolio: PortfolioResponse | null;
  pollMs: number;
  displayName: string;
  feed: FeedInfoResponse | null;
  demoAccount: boolean;
  children: ReactNode;
}) {
  const poll = usePortfolioPoll(props.initialPortfolio, props.pollMs);
  return (
    <PortfolioContext.Provider value={poll}>
      <Shell
        displayName={props.displayName}
        feed={props.feed}
        demoAccount={props.demoAccount}
        connected={!poll.failed}
      >
        {props.children}
      </Shell>
    </PortfolioContext.Provider>
  );
}

export function Shell(props: {
  displayName: string;
  feed: FeedInfoResponse | null;
  demoAccount: boolean;
  /** false when the last refresh failed (only a screen that polls can say). */
  connected?: boolean;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  // phone: the search is an icon that opens a full-screen overlay; desktop keeps the command line in the bar
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement | null>(null);
  const searchWrap = useRef<HTMLDivElement | null>(null);
  useEffect(() => setSearchOpen(false), [pathname]);
  useEffect(() => {
    if (searchOpen) searchWrap.current?.querySelector<HTMLInputElement>('input')?.focus();
  }, [searchOpen]);
  const closeSearch = (): void => {
    setSearchOpen(false);
    searchButton.current?.focus();
  };
  useStackedLabels(root);
  const keys = useKeyboard(root);
  const sim = allSimulated(props.feed);
  const source = props.feed?.source;
  const initial = props.displayName.trim().slice(0, 1).toUpperCase();
  return (
    <div ref={root} data-shell className="flex flex-1 flex-col">
      <div className="md:sticky md:top-[var(--banner-h)] md:z-20">
        <header className="flex min-h-[var(--topbar-h)] flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-bar px-2.5 py-1 md:flex-nowrap md:py-0">
          <Link href="/portfolio" aria-label="Nandi, go to portfolio">
            <Brand size={24} wordClass="max-[419px]:hidden" />
          </Link>
          <button
            ref={searchButton}
            type="button"
            data-testid="search-open"
            aria-label="Search symbols"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen(true)}
            className="ml-auto inline-flex size-11 items-center justify-center rounded-full border border-line-strong text-text-1 md:hidden"
          >
            <SearchIcon size={18} />
          </button>
          <div
            ref={searchWrap}
            role={searchOpen ? 'dialog' : undefined}
            aria-modal={searchOpen ? true : undefined}
            aria-label={searchOpen ? 'Search' : undefined}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchOpen) closeSearch();
            }}
            className={`relative md:order-none md:w-[320px] md:min-w-[200px] md:shrink ${
              searchOpen
                ? 'max-md:fixed max-md:inset-0 max-md:z-50 max-md:flex max-md:flex-col max-md:gap-2 max-md:bg-bg-0 max-md:p-3 max-md:pt-[calc(0.75rem+env(safe-area-inset-top))]'
                : 'max-md:hidden'
            }`}
          >
            <button
              type="button"
              data-testid="search-close"
              onClick={closeSearch}
              className="inline-flex min-h-11 items-center self-start px-1 text-[14px] font-semibold text-text-1 md:hidden"
            >
              ← Back
            </button>
            <SearchBox />
            <div role="status">
              {keys.hint === null ? null : (
                <div
                  data-testid="key-hint"
                  className="absolute left-0 top-full z-40 mt-1 flex w-max max-w-[min(92vw,30rem)] items-start gap-2 border border-accent bg-bg-1 px-2 py-1 text-[12px] text-text-0"
                >
                  <span>{keys.hint}</span>
                  <button
                    type="button"
                    aria-label="Dismiss hint"
                    onClick={keys.dismissHint}
                    className="inline-flex size-6 flex-none items-center justify-center text-text-2 hover:text-text-0"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>
          <span className="whitespace-nowrap text-[length:var(--fs-label)] tracking-[0.06em] text-text-2 max-[1359px]:hidden">
            SYMBOL, NAME OR /COMMAND
          </span>
          <div className="flex md:ml-auto items-center gap-3">
            <span className="sim-badge" data-testid="sim-badge">
              {sim ? 'SIM FEED' : 'SIMULATED TRADING'}
            </span>
            <span className="max-xl:hidden">
              <IstClock />
            </span>
            <span className="flex items-center gap-1 border border-line-strong px-1.5 text-[length:var(--fs-label)] leading-4 tracking-[0.06em] text-text-1 max-md:hidden">
              <span aria-hidden="true">{initial} ·</span>
              <span data-testid="user-name" className="max-w-32 truncate max-lg:hidden">
                {props.displayName}
              </span>
            </span>
            <DensityToggle />
            <LogoutButton />
          </div>
        </header>
        <AppNav onHelp={keys.openHelp} onSettings={keys.openSettings} />
      </div>
      <main id="main" className="w-full flex-1 pb-20 md:pb-0">
        {props.children}
      </main>
      <Footer feed={props.feed}>
        <span
          className="flex items-center gap-1.5 uppercase tracking-[0.06em]"
          data-testid="status-feed"
        >
          <span
            aria-hidden="true"
            className={`size-[7px] rounded-full ${props.connected === false ? 'bg-warn' : 'bg-gain'}`}
          />
          {props.connected === false ? 'Not refreshing' : 'Connected'}
          {sim ? ' · SIM feed' : source === undefined ? '' : ` · ${source}`}
        </span>
        {props.demoAccount ? (
          <span data-testid="demo-notice">
            You are using a temporary demo account. It cannot be recovered after you sign out.
          </span>
        ) : null}
      </Footer>
      {keys.dialogs}
    </div>
  );
}
