import Link from 'next/link';
import { AuthTabs } from '../../components/auth-tabs';
import { Brand } from '../../components/brand';
import { ExampleLedger } from '../../components/decor';
import { Footer } from '../../components/footer';
import { CheckCircleIcon } from '../../components/icons';
import { getFeedInfo } from '../../lib/feed';
import { allSimulated } from '../../lib/feed-claims';

/**
 * Sign-in and registration (M12): the pitch on the left, the form card on the right, no private navigation. On a phone the
 * pitch shrinks to the mark and the headline so the form is on the first screen. Everything decorative is aria-hidden.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const feed = await getFeedInfo();
  const sim = allSimulated(feed);
  const chips = ['Virtual $10,000', 'Auditable ledger', ...(sim ? ['Prices labelled SIM'] : [])];
  return (
    <>
      <main id="main" className="relative flex w-full flex-1 flex-col">
        <div className="relative z-[1] flex flex-1 flex-col lg:flex-row">
          <section className="flex flex-col px-3 pt-4 lg:flex-[1.15] lg:px-12 lg:pt-8">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link href="/login" aria-label="VANTAGE home">
                <Brand />
              </Link>
              <p className="text-[12px] text-text-3">
                Virtual money, simulated market data. Not a brokerage.
              </p>
            </div>

            <div className="mt-4 max-w-[600px] lg:mt-14">
              <p className="text-[28px] font-semibold leading-[1.06] tracking-[-0.03em] text-text-0 md:text-[40px] lg:text-[48px]">
                Practise trading.
                <br />
                <span className="text-accent">Risk nothing.</span>
              </p>
              <p className="mt-3 max-w-[500px] text-[15px] leading-6 text-text-2 max-md:hidden">
                Start with $10,000 of virtual cash. Every trade is posted to an exact, auditable
                ledger, so your balance always adds up.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2 max-md:hidden">
                {chips.map((c) => (
                  <li
                    key={c}
                    className="inline-flex items-center gap-2 border border-line-strong bg-bg-1 px-2.5 py-1 text-[12px] text-text-1"
                  >
                    <CheckCircleIcon size={14} className="text-up" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>

            {/* an illustration only: an example entry with its own label and no price */}
            <div aria-hidden="true" className="mt-6 w-full max-w-[400px] max-lg:hidden">
              <div className="pn px-4 py-3">
                <ExampleLedger />
              </div>
            </div>
          </section>

          <section className="flex items-start justify-center px-2 py-3 lg:flex-1 lg:px-10 lg:py-8">
            <div className="fade-up w-full max-w-[440px] border border-line-strong border-t-2 border-t-accent bg-bg-1 p-4 md:p-6">
              <AuthTabs />
              {children}
              <p className="mt-4 text-center text-[12px] leading-5 text-text-3">
                Practice only. Nothing here is real money or a real order.{' '}
                <Link href="/about" className="underline underline-offset-2">
                  About this project
                </Link>
              </p>
            </div>
          </section>
        </div>

        {sim ? (
          <div
            aria-hidden="true"
            className="relative z-[1] flex h-8 items-center gap-8 border-t border-line px-12 text-[12px] max-lg:hidden"
          >
            <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.08em] text-accent-text">
              <span className="live-dot size-[7px] rounded-full bg-accent" />
              SIM PRICES
            </span>
            {['BTC-USD', 'ETH-USD', 'SOL-USD', 'AAPL', 'NVDA', 'SPY'].map((s) => (
              <b key={s} className="font-semibold text-text-3">
                {s}
              </b>
            ))}
          </div>
        ) : null}
      </main>
      <Footer feed={feed} />
    </>
  );
}
