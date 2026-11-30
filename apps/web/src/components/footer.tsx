import Link from 'next/link';
import type { FeedInfoResponse } from '@vantage/contracts';

/**
 * Shown on every page: this is a simulator, not a brokerage (PRD, ARCHITECTURE section 8). In demo mode (D-77, from the
 * API) it also says that the prices are simulated and the money is virtual.
 */
export function Footer({ feed }: { feed?: FeedInfoResponse | null }) {
  const demo = feed?.demoMode === true;
  return (
    <footer
      data-testid="virtual-money-notice"
      className="mt-auto border-t border-line bg-bg-1 px-4 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-2 text-[11px] leading-4 text-text-3 max-md:text-center md:px-5 md:pb-2"
    >
      Virtual money — not real trading. VANTAGE is a simulator, not a brokerage.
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
