import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PortfolioHistoryResponse, PortfolioResponse } from '@vantage/contracts';
import { LoadError } from '../../../components/load-error';
import { PortfolioView } from '../../../components/portfolio-view';
import { SampleActivity } from '../../../components/sample-activity';
import { getWebConfig } from '../../../lib/config';
import { requireSession, serverGet } from '../../../lib/server-api';

export const metadata: Metadata = { title: 'Portfolio' };

export default async function PortfolioPage() {
  const [me, portfolio, history] = await Promise.all([
    requireSession(),
    serverGet('/v1/portfolio', PortfolioResponse),
    serverGet('/v1/portfolio/history', PortfolioHistoryResponse),
  ]);
  if (!portfolio.ok) {
    if (portfolio.kind === 'unauthenticated') redirect('/login?reason=expired');
    return <LoadError failure={portfolio} what="Portfolio" />;
  }
  const config = getWebConfig();
  // D-118: the demo helpers exist only when the demo is switched on AND this is a temporary demo account
  const demo = config.demoAccounts && me.email.endsWith('@demo.invalid');
  return (
    <>
      {demo && portfolio.data.positions.length === 0 ? (
        <section
          aria-label="Welcome"
          data-testid="demo-welcome"
          className="mb-4 rounded-md border border-line bg-bg-1 p-4 text-[13px] text-text-1"
        >
          <p className="mb-1 text-[14px] font-semibold text-text-0">Welcome to your demo account</p>
          <p>
            It holds $10,000 of virtual money. Pick a symbol from the{' '}
            <Link href="/instruments/AAPL" data-testid="demo-welcome-watchlist">
              watchlist
            </Link>{' '}
            to place your first trade, or read{' '}
            <Link href="/about" data-testid="demo-welcome-about">
              how it all works and what is simulated
            </Link>
            .
          </p>
        </section>
      ) : null}
      {demo ? <SampleActivity accountId={me.id} /> : null}
      <PortfolioView
        initial={portfolio.data}
        history={history.ok ? history.data.snapshots : null}
        pollMs={config.portfolioPollMs}
      />
    </>
  );
}
