import Link from 'next/link';
import { BrandMark } from '../../components/brand';
import { Footer } from '../../components/footer';
import { getFeedInfo } from '../../lib/feed';

/** Sign-in and registration (M15, after docs/design/m15/signin.html): the mark and the form, centred; no private navigation. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const feed = await getFeedInfo();
  return (
    <>
      <main
        id="main"
        data-brand="green"
        className="auth-glow flex w-full flex-1 items-center justify-center px-4 py-10"
      >
        <div className="fade-up flex w-full max-w-[420px] flex-col gap-6">
          <div className="flex flex-col items-center gap-2">
            <Link
              href="/login"
              aria-label="Nandi home"
              className="flex flex-col items-center gap-3"
            >
              <BrandMark size={56} />
              <span className="text-[32px] font-semibold leading-10 tracking-[-0.03em] text-text-0">
                Nan<span className="text-accent">di</span>
              </span>
            </Link>
            {/* the feed bar is not shown here: this line is what says the prices are simulated */}
            <p className="text-center text-[12px] text-text-3">
              Virtual money, simulated market data. Not a brokerage.
            </p>
          </div>
          {children}
        </div>
      </main>
      <Footer feed={feed} />
    </>
  );
}
