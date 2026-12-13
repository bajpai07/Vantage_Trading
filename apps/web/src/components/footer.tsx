import Link from 'next/link';
import type { ReactNode } from 'react';
import type { FeedInfoResponse } from '@vantage/contracts';

/**
 * Shown on every page: this is a simulator, not a brokerage (PRD, ARCHITECTURE section 8). In demo mode (D-77, from the
 * API) it also says that the prices are simulated and the money is virtual.
 */
export function Footer({
  feed,
  children,
}: {
  feed?: FeedInfoResponse | null;
  /** Status items shown before the notices (the signed-in shell's status bar). */
  children?: ReactNode;
}) {
  const demo = feed?.demoMode === true;
  // the signed-in shell: ONE short line; the full disclaimer is on the About page
  if (children !== undefined)
    return (
      <footer
        data-testid="virtual-money-notice"
        className="mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 border-t border-line bg-bar px-2.5 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-1 text-[length:var(--fs-label)] leading-4 text-text-2 md:min-h-[var(--status-h)] md:justify-start md:py-[3px]"
      >
        {children}
        <span>Virtual money · demo account</span>
        <Link href="/about" data-testid="about-link" className="underline underline-offset-2">
          About
        </Link>
      </footer>
    );
  return (
    <footer
      data-testid="virtual-money-notice"
      className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-0.5 border-t border-line bg-bar px-2.5 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-1 text-[length:var(--fs-label)] leading-4 tracking-[0.04em] text-text-2 max-md:justify-center max-md:text-center md:min-h-[var(--status-h)] md:py-[3px]"
    >
      Virtual money — not real trading. Nandi is a simulator, not a brokerage.
      {demo ? (
        <span data-testid="demo-footer">
          {' '}
          This is a demo: prices are simulated and nothing here is real.
        </span>
      ) : null}{' '}
      <Link href="/about" data-testid="about-link" className="underline underline-offset-2">
        About
      </Link>{' '}
      <Link
        href="/third-party-notices"
        data-testid="notices-link"
        className="underline underline-offset-2"
      >
        Third-party notices
      </Link>
    </footer>
  );
}
