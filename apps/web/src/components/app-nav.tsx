'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/** The function-key bar (desktop and tablet). Only keys with something behind them are listed (D-127). */
export const FKEYS = [
  { key: 'F1', action: 'help', label: 'Help' },
  { key: 'F2', href: '/markets', label: 'Markets', match: '/markets' },
  { key: 'F3', href: '/instruments/AAPL', label: 'Chart', match: '/instruments' },
  { key: 'F4', href: '/orders', label: 'Orders', match: '/orders' },
  { key: 'F5', href: '/portfolio', label: 'Portfolio', match: '/portfolio' },
  { key: 'F6', href: '/ledger', label: 'Ledger', match: '/ledger' },
  { key: 'F9', action: 'settings', label: 'Settings' },
] as const;

const MORE = [
  ['/orders', 'Orders'],
  ['/ledger', 'Ledger'],
  ['/activity', 'Activity'],
  ['/about', 'About'],
  ['/third-party-notices', 'Third-party notices'],
] as const;

/** The phone's "Trade" tab: the instrument page opens its ticket sheet when it hears this. */
export const TRADE_EVENT = 'vantage:trade';

const TAB =
  'flex min-h-12 w-full items-center justify-center border-t-2 font-[family-name:var(--font-cond)] text-[length:var(--fs-body)] font-semibold uppercase tracking-[0.1em]';

/**
 * Primary navigation: the F-key bar on wider screens, a bottom tab bar (Chart, Trade, Positions, Orders, More) below
 * 768 px. The current page is marked with aria-current and a rule, not by colour alone.
 */
export function AppNav({ onHelp, onSettings }: { onHelp: () => void; onSettings: () => void }) {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  const at = (match: string): boolean => pathname === match || pathname.startsWith(`${match}/`);
  const onChart = at('/instruments');
  const tab = (current: boolean): string =>
    `${TAB} ${current ? 'border-accent bg-bg-3 text-accent' : 'border-transparent text-text-2'}`;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)] md:static md:z-auto md:border-b md:border-t-0 md:pb-0"
    >
      <ul className="hidden h-[var(--fkeybar-h)] md:flex">
        {FKEYS.map((f) => {
          const current = 'match' in f && at(f.match);
          const className = `flex items-center gap-1.5 border-r border-line-soft px-3 font-[family-name:var(--font-cond)] text-[length:var(--fs-label)] font-medium uppercase tracking-[0.08em] text-accent hover:bg-bg-2 hover:text-accent ${
            current ? 'bg-bg-3 shadow-[inset_0_-2px_0_var(--accent)]' : ''
          }`;
          const content = (
            <>
              <b
                aria-hidden="true"
                className="bg-fkey px-1 font-mono text-[length:var(--fs-label)] font-semibold leading-[1.3] text-ink"
              >
                {f.key}
              </b>
              {f.label}
            </>
          );
          return (
            <li key={f.key} className="flex">
              {'href' in f ? (
                <Link
                  href={f.href}
                  aria-current={current ? 'page' : undefined}
                  data-testid={`fkey-${f.key}`}
                  className={className}
                >
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  data-testid={`fkey-${f.key}`}
                  aria-haspopup="dialog"
                  onClick={f.action === 'help' ? onHelp : onSettings}
                  className={className}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {more ? (
        <ul
          id="more-menu"
          data-testid="more-menu"
          className="absolute inset-x-0 bottom-full border-t border-line bg-panel-head md:hidden"
        >
          {MORE.map(([href, label]) => (
            <li key={href} className="border-b border-line-soft">
              <Link
                href={href}
                aria-current={at(href) ? 'page' : undefined}
                className="flex min-h-12 items-center px-4 text-[length:var(--fs-body)] text-text-0 hover:text-text-0"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="grid grid-cols-5 md:hidden">
        <li>
          <Link
            href="/markets"
            data-testid="tab-markets"
            aria-current={at('/markets') ? 'page' : undefined}
            className={tab(at('/markets'))}
          >
            Markets
          </Link>
        </li>
        <li>
          <Link
            href="/instruments/AAPL"
            aria-current={onChart ? 'page' : undefined}
            className={tab(onChart)}
          >
            Chart
          </Link>
        </li>
        <li>
          {onChart ? (
            <button
              type="button"
              data-testid="tab-trade"
              onClick={() => window.dispatchEvent(new Event(TRADE_EVENT))}
              className={tab(false)}
            >
              Trade
            </button>
          ) : (
            <Link href="/instruments/AAPL#trade" data-testid="tab-trade" className={tab(false)}>
              Trade
            </Link>
          )}
        </li>
        <li>
          <Link
            href="/portfolio"
            aria-current={at('/portfolio') ? 'page' : undefined}
            className={tab(at('/portfolio'))}
          >
            Positions
          </Link>
        </li>
        <li>
          <button
            type="button"
            data-testid="tab-more"
            aria-expanded={more}
            aria-controls="more-menu"
            onClick={() => setMore((v) => !v)}
            className={tab(more || at('/activity') || at('/ledger') || at('/orders'))}
          >
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}
