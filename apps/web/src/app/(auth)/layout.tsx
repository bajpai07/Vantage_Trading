import Link from 'next/link';
import { AuthTabs } from '../../components/auth-tabs';
import { Avatar } from '../../components/avatar';
import { Brand } from '../../components/brand';
import { CandleBackdrop, ExampleLedger, Sparkline } from '../../components/decor';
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
      <main
        id="main"
        className="auth-bg relative flex w-full flex-1 flex-col overflow-hidden lg:min-h-[800px]"
      >
        <div aria-hidden="true" className="grid-texture absolute inset-0 max-lg:hidden" />
        <CandleBackdrop className="pointer-events-none absolute left-0 top-[336px] h-[420px] w-[760px] max-lg:hidden" />

        <div className="relative z-[1] flex flex-1 flex-col lg:flex-row">
          <section className="relative flex flex-col px-5 pt-6 lg:h-[756px] lg:flex-[1.15] lg:self-start lg:px-[72px] lg:pt-10">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link href="/login" aria-label="VANTAGE home">
                <Brand />
              </Link>
              <p className="text-[12px] text-text-3">
                Virtual money, simulated market data. Not a brokerage.
              </p>
            </div>

            <div className="fade-up mt-6 max-w-[600px] lg:mt-20">
              <p className="text-[30px] font-semibold leading-[1.08] tracking-[-0.04em] text-text-0 md:text-[44px] lg:text-[62px] lg:leading-[1.02]">
                Practise trading.
                <br />
                <span className="grad-text">Risk nothing.</span>
              </p>
              <p className="mt-5 max-w-[500px] text-[17px] leading-[1.6] text-text-2 max-md:hidden">
                Start with $10,000 of virtual cash. Every trade is posted to an exact, auditable
                ledger, so your balance always adds up.
              </p>
              <ul className="mt-6 flex flex-wrap gap-2.5 max-md:hidden">
                {chips.map((c) => (
                  <li
                    key={c}
                    className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-wash px-3 py-2 text-[13px] text-text-1"
                  >
                    <CheckCircleIcon className="text-up" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>

            {/* illustrations only: an example entry and a chip with no price */}
            <div aria-hidden="true" className="relative mt-auto h-[300px] max-lg:hidden">
              <div className="fade-in-up delay-3 absolute bottom-12 left-0">
                <div className="glass floaty w-[372px] px-[18px] py-4">
                  <ExampleLedger />
                </div>
              </div>
              <div className="fade-in-up delay-2 absolute bottom-[236px] left-[250px]">
                <div className="glass floaty-rev flex w-[250px] items-center gap-3 !rounded-[14px] px-4 py-3">
                  <Avatar symbol="BTC-USD" />
                  <span className="flex-1">
                    <span className="block text-[13px] font-semibold text-text-0">BTC-USD</span>
                    <span className="chip mt-1 !text-[10px]">SIM · example</span>
                  </span>
                  <Sparkline className="h-7 w-[72px]" />
                </div>
              </div>
            </div>
          </section>

          <section className="flex items-start justify-center px-4 py-6 lg:flex-1 lg:px-10 lg:py-12">
            <div className="ring-card fade-up delay-1 w-full max-w-[440px]">
              <div className="rounded-[21px] bg-bg-1 p-5 md:p-8">
                <AuthTabs />
                {children}
                <p className="mt-5 text-center text-[12px] leading-5 text-text-3">
                  Practice only. Nothing here is real money or a real order.{' '}
                  <Link href="/about" className="underline underline-offset-2">
                    About this project
                  </Link>
                </p>
              </div>
            </div>
          </section>
        </div>

        {sim ? (
          <div
            aria-hidden="true"
            className="relative z-[1] flex h-11 items-center gap-8 border-t border-line px-[72px] text-[12px] max-lg:hidden"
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
