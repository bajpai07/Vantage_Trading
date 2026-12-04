import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  InstrumentNamesResponse,
  ListOrdersResponse,
  PortfolioHistoryResponse,
  PortfolioResponse,
} from '@vantage/contracts';
import { LoadError } from '../../../components/load-error';
import { OrdersList } from '../../../components/orders-list';
import { PortfolioView } from '../../../components/portfolio-view';
import { SampleActivity } from '../../../components/sample-activity';
import { getWebConfig } from '../../../lib/config';
import { MARKET_SYMBOLS } from '../../../lib/market-symbols';
import { requireSession, serverGet } from '../../../lib/server-api';

export const metadata: Metadata = { title: 'Portfolio' };

export default async function PortfolioPage() {
  const [me, portfolio, history, orders, openOrders, names] = await Promise.all([
    requireSession(),
    serverGet('/v1/portfolio', PortfolioResponse),
    serverGet('/v1/portfolio/history', PortfolioHistoryResponse),
    serverGet('/v1/orders?limit=50', ListOrdersResponse),
    serverGet('/v1/orders?status=open&limit=100', ListOrdersResponse),
    serverGet(
      `/v1/instruments?symbols=${encodeURIComponent(MARKET_SYMBOLS.join(','))}`,
      InstrumentNamesResponse,
    ),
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
      <PortfolioView
        initial={portfolio.data}
        history={history.ok ? history.data.snapshots : null}
        pollMs={config.portfolioPollMs}
        marketNames={
          names.ok ? Object.fromEntries(names.data.instruments.map((i) => [i.symbol, i.name])) : {}
        }
        intro={
          demo ? (
            // the two first-run cards sit side by side, under the money
            <div className="flex flex-col gap-3 empty:hidden [&>section]:!mb-0">
              {portfolio.data.positions.length === 0 ? (
                <section
                  aria-label="Welcome"
                  data-testid="demo-welcome"
                  className="card border-l-2 !border-l-accent p-4 text-[13px] text-text-2"
                >
                  <p className="text-[14px] font-semibold text-text-0">
                    Welcome to your demo account
                  </p>
                  <p className="mt-1 leading-5">
                    It holds $10,000 of virtual money. Pick a symbol and place your first trade.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href="/instruments/AAPL"
                      data-testid="demo-welcome-watchlist"
                      className="btn btn-primary btn-sm"
                    >
                      Start trading
                    </Link>
                    <Link
                      href="/about"
                      data-testid="demo-welcome-about"
                      className="btn btn-ghost btn-sm"
                    >
                      How it works
                    </Link>
                  </div>
                </section>
              ) : null}
              <SampleActivity accountId={me.id} />
            </div>
          ) : null
        }
        openOrders={
          <section aria-label="Open orders" tabIndex={-1} className="pn min-w-0">
            <div className="ph">
              <span className="ph-n" aria-hidden="true">
                8
              </span>
              <h2>Open orders</h2>
              <Link href="/orders" className="ph-meta inline-flex min-h-6 items-center">
                Order history
              </Link>
            </div>
            <div className="px-2 py-1">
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
                    Cancel releases exactly what was reserved. Orders fill when a fresh quote
                    crosses your limit.
                  </p>
                </>
              ) : (
                <p className="text-[13px] text-text-2" data-testid="open-orders-unavailable">
                  Your open orders are not available right now.
                </p>
              )}
            </div>
          </section>
        }
      />
    </>
  );
}
