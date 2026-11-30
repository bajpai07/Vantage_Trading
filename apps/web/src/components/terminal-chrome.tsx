'use client';

import Link from 'next/link';
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { direction, formatMoney, formatSigned } from '../lib/money';
import { usePortfolioPoll } from '../lib/use-portfolio-poll';
import type { PortfolioPoll } from '../lib/use-portfolio-poll';
import { AppNav } from './app-nav';
import { Brand } from './brand';
import { LogoutButton } from './logout-button';
import { SearchBox } from './search-box';

const PortfolioContext = createContext<PortfolioPoll | null>(null);

/** The terminal's single portfolio poll (header Equity, bottom panel positions). */
export function usePortfolio(): PortfolioPoll {
  const p = useContext(PortfolioContext);
  if (p === null) throw new Error('usePortfolio is used outside the terminal chrome');
  return p;
}

const FIGURE = 'num block text-[15px] font-semibold leading-5 tracking-[-0.01em] md:text-[17px]';

/** Total return as the server computed it (equity minus starting capital): sign, glyph and word, never colour alone. */
function TotalReturn({ value }: { value: string }) {
  const d = direction(value);
  const tone = d === 'up' ? 'pill-gain' : d === 'down' ? 'pill-loss' : '';
  return (
    <span className={`pill num ${tone}`}>
      {d === 'flat' ? null : <span aria-hidden="true">{d === 'up' ? '▲' : '▼'}</span>}
      {formatSigned(value)}
      {d === 'flat' ? null : <span className="sr-only">({d === 'up' ? 'gain' : 'loss'})</span>}
    </span>
  );
}

function HeaderStats() {
  const p = usePortfolio();
  return (
    <div className="flex items-center gap-5 xl:gap-6">
      <div>
        <span className="lbl block">Equity</span>
        <b data-testid="header-equity" className={`${FIGURE} text-text-0`}>
          {p.data === null ? '—' : `$${formatMoney(p.data.equity)}`}
        </b>
        {p.failed ? (
          <span className="block text-[11px] text-stale" data-testid="header-equity-stale">
            (not refreshed)
          </span>
        ) : null}
      </div>
      <div className="hidden xl:block">
        <span className="lbl block">Cash</span>
        <span data-testid="header-cash" className={`${FIGURE} text-text-0`}>
          {p.data === null ? '—' : `$${formatMoney(p.data.cash)}`}
        </span>
      </div>
      <div className="hidden min-[1400px]:block">
        <span className="lbl block">Total return</span>
        {p.data === null || p.data.totalReturn === null ? (
          <span className={`${FIGURE} text-text-2`}>—</span>
        ) : (
          <TotalReturn value={p.data.totalReturn} />
        )}
      </div>
    </div>
  );
}

/**
 * The persistent app header (M12 mocks): mark, nav, global search, the account figures from the portfolio endpoint, the
 * SIM badge and the account. The "simulated market data" bar above it comes from the root layout and stays on every page.
 */
export function TerminalChrome(props: {
  initialPortfolio: PortfolioResponse | null;
  pollMs: number;
  displayName: string;
  children: ReactNode;
}) {
  const poll = usePortfolioPoll(props.initialPortfolio, props.pollMs);
  const initial = props.displayName.trim().slice(0, 1).toUpperCase();
  return (
    <PortfolioContext.Provider value={poll}>
      <header className="border-b border-line bg-bg-1 md:sticky md:top-[var(--banner-h)] md:z-20">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 md:min-h-[var(--topbar-h)] md:py-0 md:justify-start lg:gap-x-5 lg:px-5">
          <Link href="/portfolio" aria-label="VANTAGE, go to portfolio">
            <Brand wordClass="max-[419px]:hidden md:max-[1439px]:hidden" />
          </Link>
          <AppNav />
          <div className="order-last w-full md:order-none md:w-auto md:min-w-[180px] md:max-w-[340px] md:flex-1">
            <SearchBox />
          </div>
          <div className="md:ml-auto">
            <HeaderStats />
          </div>
          <span className="sim-badge" data-testid="sim-badge">
            SIM<span className="max-[1399px]:hidden">&nbsp;· VIRTUAL MONEY</span>
          </span>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="hidden size-9 items-center justify-center rounded-full border border-line-strong bg-bg-3 text-[13px] font-semibold text-text-0 lg:inline-flex"
            >
              {initial}
            </span>
            <span
              data-testid="user-name"
              className="hidden max-w-24 truncate text-[12px] text-text-2 xl:inline"
            >
              {props.displayName}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main id="main" className="glow-top w-full flex-1 pb-20 md:pb-6">
        {props.children}
      </main>
    </PortfolioContext.Provider>
  );
}
