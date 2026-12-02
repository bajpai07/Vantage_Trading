'use client';

// The shell of every signed-in screen (M13, D-125): top bar with the command line, the function-key bar, the screen,
// and a status bar that also carries the legal footer.
import Link from 'next/link';
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { FeedInfoResponse, PortfolioResponse } from '@vantage/contracts';
import { allSimulated } from '../lib/feed-claims';
import { formatMoney } from '../lib/money';
import { usePortfolioPoll } from '../lib/use-portfolio-poll';
import type { PortfolioPoll } from '../lib/use-portfolio-poll';
import { AppNav } from './app-nav';
import { Brand } from './brand';
import { Footer } from './footer';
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

function HeaderEquity() {
  const p = usePortfolio();
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-[10px] tracking-[0.08em] text-text-2">EQUITY</span>
      <b data-testid="header-equity" className="num text-[13px] font-semibold text-text-0">
        {p.data === null ? '—' : `$${formatMoney(p.data.equity)}`}
      </b>
      {p.failed ? (
        <span className="text-[10px] text-stale" data-testid="header-equity-stale">
          (not refreshed)
        </span>
      ) : null}
    </span>
  );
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
        topExtra={<HeaderEquity />}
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
  topExtra?: ReactNode;
  children: ReactNode;
}) {
  const sim = allSimulated(props.feed);
  const source = props.feed?.source;
  const initial = props.displayName.trim().slice(0, 1).toUpperCase();
  return (
    <div data-shell className="flex flex-1 flex-col">
      <div className="md:sticky md:top-[var(--banner-h)] md:z-20">
        <header className="flex min-h-[var(--topbar-h)] flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-bar px-2.5 py-1 md:flex-nowrap md:py-0">
          <Link href="/portfolio" aria-label="VANTAGE, go to portfolio">
            <Brand size={14} wordClass="max-[419px]:hidden" />
          </Link>
          <div className="order-last w-full md:order-none md:w-[320px] md:min-w-[200px] md:shrink">
            <SearchBox />
          </div>
          <span className="whitespace-nowrap text-[10px] tracking-[0.06em] text-text-2 max-[1359px]:hidden">
            TYPE A SYMBOL OR PART OF A NAME
          </span>
          <div className="ml-auto flex items-center gap-3">
            {props.topExtra}
            <span className="sim-badge" data-testid="sim-badge">
              {sim ? 'SIM FEED' : 'SIMULATED TRADING'}
            </span>
            <span className="max-xl:hidden">
              <IstClock />
            </span>
            <span className="flex items-center gap-1 border border-line-strong px-1.5 text-[10px] leading-4 tracking-[0.06em] text-text-1 max-md:hidden">
              <span aria-hidden="true">{initial} ·</span>
              <span data-testid="user-name" className="max-w-32 truncate max-lg:hidden">
                {props.displayName}
              </span>
            </span>
            <LogoutButton />
          </div>
        </header>
        <AppNav />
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
    </div>
  );
}
