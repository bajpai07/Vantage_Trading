import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ListOrdersResponse,
  PortfolioHistoryResponse,
  PortfolioResponse,
} from '@vantage/contracts';
import { LoadError } from '../../../components/load-error';
import { OrdersList } from '../../../components/orders-list';
import { PortfolioView } from '../../../components/portfolio-view';
import { SampleActivity } from '../../../components/sample-activity';
import { getWebConfig } from '../../../lib/config';
import { requireSession, serverGet } from '../../../lib/server-api';

export const metadata: Metadata = { title: 'Portfolio' };

export default async function PortfolioPage() {
  const [me, portfolio, history, orders, openOrders] = await Promise.all([
    requireSession(),
    serverGet('/v1/portfolio', PortfolioResponse),
    serverGet('/v1/portfolio/history', PortfolioHistoryResponse),
    serverGet('/v1/orders?limit=50', ListOrdersResponse),
    serverGet('/v1/orders?status=open&limit=100', ListOrdersResponse),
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
          className="card fade-up mb-4 !border-accent-line p-5 text-[13px] text-text-1"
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
        openOrders={
          <section aria-label="Open orders" className="card min-w-0 self-start px-5 pb-4 pt-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-text-0">Open orders</h2>
              <Link href="/orders" className="text-[12px]">
                Order history
              </Link>
            </div>
            {orders.ok && openOrders.ok ? (
              <>
                <OrdersList
                  initial={orders.data}
                  open={openOrders.data}
                  view="open"
                  cards
                  pollMs={config.ordersPollMs}
                />
                <p className="text-[12px] leading-5 text-text-3">
                  Cancel releases exactly what was reserved. Orders fill when a fresh quote crosses
                  your limit.
                </p>
              </>
            ) : (
              <p className="text-[13px] text-text-2" data-testid="open-orders-unavailable">
                Your open orders are not available right now.
              </p>
            )}
          </section>
        }
      />
    </>
  );
}
