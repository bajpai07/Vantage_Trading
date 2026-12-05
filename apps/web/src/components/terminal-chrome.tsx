'use client';

// The shell of every signed-in screen (M13, D-125): top bar with the command line, the function-key bar, the screen,
// and a status bar that also carries the legal footer.
import Link from 'next/link';
import { createContext, useContext, useRef } from 'react';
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
import { SearchBox } from './search-box';

const PortfolioContext = createContext<PortfolioPoll | null>(null);

/** The terminal's single portfolio poll (header Equity, bottom panel positions). */
export function usePortfolio(): PortfolioPoll {
  const p = useContext(PortfolioContext);
  if (p === null) throw new Error('usePortfolio is used outside the terminal chrome');
  return p;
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
  const keys = useKeyboard(root);
  const sim = allSimulated(props.feed);
  const source = props.feed?.source;
  const initial = props.displayName.trim().slice(0, 1).toUpperCase();
  return (
    <div ref={root} data-shell className="flex flex-1 flex-col">
      <div className="md:sticky md:top-[var(--banner-h)] md:z-20">
        <header className="flex min-h-[var(--topbar-h)] flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-bar px-2.5 py-1 md:flex-nowrap md:py-0">
          <Link href="/portfolio" aria-label="VANTAGE, go to portfolio">
            <Brand size={14} wordClass="max-[419px]:hidden" />
          </Link>
          <div className="relative order-last w-full md:order-none md:w-[320px] md:min-w-[200px] md:shrink">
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
          <div className="ml-auto flex items-center gap-3">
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
