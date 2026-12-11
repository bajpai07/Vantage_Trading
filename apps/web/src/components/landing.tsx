// The public home page for signed-out visitors (D-120; rebuilt for Nandi, M15, D-143, after docs/design/m15/landing.html).
// Everything below the buttons is a static picture of the product with SAMPLE numbers, marked "Sample data": no account data,
// no price from the API, no arithmetic. The only request of its own is the demo button's. Claims about simulated prices appear
// only when the server says they are true here.
//
// Photo credit: public/nandi-statue.webp is "Black and White Nandi Statue in Chhatikara" by Neel Kamal Tiwari, Pexels (Pexels
// licence, free for commercial use), background removed. See docs/CREDITS.md.
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRightIcon, ShieldIcon } from './icons';
import { BrandMark } from './brand';
import { DemoButton } from './demo-button';
import { CANDLES, MOVING_AVERAGE } from './landing-chart';

const NAV = [
  ['#markets', 'Markets'],
  ['#trade', 'Trade'],
  ['#ledger', 'Ledger'],
  ['/login', 'Portfolio'],
] as const;

/** Sample figures, written as text. [symbol, badge, name, price, change] */
type Row = readonly [string, string, string, string, string];
const BTC: Row = ['BTC', 'BTC', 'Bitcoin', '67,420.50', '+2.14%'];
const ETH: Row = ['ETH', 'ETH', 'Ethereum', '3,100.00', '+1.20%'];
const SOL: Row = ['SOL', 'SOL', 'Solana', '172.10', '+4.52%'];
const NVDA: Row = ['NVDA', 'NVD', 'NVIDIA', '195.40', '+3.10%'];
const AAPL: Row = ['AAPL', 'AAP', 'Apple', '227.83', '-0.40%'];
const TSLA: Row = ['TSLA', 'TSL', 'Tesla', '341.20', '-1.05%'];
const MSFT: Row = ['MSFT', 'MSF', 'Microsoft', '431.90', '+0.62%'];
const SPY: Row = ['SPY', 'SPY', 'S&P 500 ETF', '589.30', '+0.31%'];

const MARKETS = [BTC, ETH, SOL, NVDA, AAPL];
const TICKER = [BTC, ETH, NVDA, AAPL, SOL, TSLA, MSFT, SPY];

/** Order book rows: price, size, and the width of the depth bar written as a class (no inline style under the CSP). */
const ASKS = [
  ['67,428.0', '0.42', 'bg-[length:34%_100%]'],
  ['67,426.5', '0.88', 'bg-[length:52%_100%]'],
  ['67,424.0', '1.30', 'bg-[length:78%_100%]'],
  ['67,422.5', '0.64', 'bg-[length:44%_100%]'],
  ['67,421.0', '0.25', 'bg-[length:22%_100%]'],
] as const;
const BIDS = [
  ['67,419.5', '0.51', 'bg-[length:30%_100%]'],
  ['67,418.0', '1.10', 'bg-[length:66%_100%]'],
  ['67,416.5', '0.93', 'bg-[length:54%_100%]'],
  ['67,414.0', '1.75', 'bg-[length:92%_100%]'],
  ['67,412.5', '0.70', 'bg-[length:40%_100%]'],
] as const;

const GRID_Y = ['8.0', '69.5', '131.0', '192.5', '254.0'] as const;

const tone = (change: string) => (change.startsWith('-') ? 'text-down' : 'text-up');

function BookRow({
  price,
  size,
  bar,
  ask,
}: Record<'price' | 'size' | 'bar', string> & { ask?: boolean }) {
  return (
    <div className={`depth-row ${ask === true ? 'depth-ask' : 'depth-bid'} ${bar}`}>
      <span className={ask === true ? 'text-down' : 'text-up'}>{price}</span>
      <span className="text-text-1">{size}</span>
    </div>
  );
}

function PrimaryCta({ demo }: { demo: boolean }) {
  return demo ? (
    <DemoButton enabled variant="hero" />
  ) : (
    <Link href="/register" className="cta">
      Create account
      <ArrowRightIcon size={26} />
    </Link>
  );
}

function Terminal() {
  return (
    <div className="term-persp">
      <div className="term-tilt text-[13px]">
        <div className="flex items-center gap-6 border-b border-line px-5 py-3.5 text-text-2">
          <span className="text-[16px] font-bold tracking-[-0.02em] text-text-0">
            nandi<span className="text-accent"> pro</span>
          </span>
          <span className="text-text-0">Portfolio</span>
          <span className="max-md:hidden">Spot</span>
          <span className="max-md:hidden">Ledger</span>
          <span className="ml-auto size-[26px] rounded-full bg-text-0/20" />
        </div>
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border-b border-line px-5 py-3.5">
          <span className="text-[16px] font-bold">BTC-USD</span>
          <span className="num text-[24px] font-semibold text-up">67,420.50</span>
          <span className="num font-semibold text-up">+2.14%</span>
          <span className="num text-[12px] text-text-2">24h High 67,980.00</span>
          <span className="num text-[12px] text-text-2">24h Low 65,102.10</span>
          <span className="num text-[12px] text-text-2">Vol 12,480 BTC</span>
        </div>
        <div className="flex">
          <div className="min-w-0 flex-1 md:border-r md:border-line">
            <div className="flex gap-2.5 px-4 py-2.5 text-[12px] text-text-2">
              <span className="rounded-md bg-text-0/10 px-2.5 py-1 text-text-0">1h</span>
              <span className="px-2.5 py-1">Compare</span>
              <span className="px-2.5 py-1">Indicators</span>
            </div>
            <svg
              viewBox="0 0 760 330"
              className="block h-auto w-full"
              role="img"
              aria-label="Candlestick chart with volume and moving average, sample data"
            >
              {GRID_Y.map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="760"
                  y2={y}
                  className="stroke-text-0"
                  strokeOpacity="0.06"
                />
              ))}
              {CANDLES.map(([wx, wt, wb, up, bx, by, bh, vy, vh]) => {
                const fill = up === 1 ? 'fill-up' : 'fill-down';
                return (
                  <g key={wx}>
                    <line
                      x1={wx}
                      y1={wt}
                      x2={wx}
                      y2={wb}
                      strokeWidth="1.4"
                      className={up === 1 ? 'stroke-up' : 'stroke-down'}
                    />
                    <rect x={bx} y={by} width="8.8" height={bh} rx="1" className={fill} />
                    <rect
                      x={bx}
                      y={vy}
                      width="8.8"
                      height={vh}
                      fillOpacity="0.28"
                      className={fill}
                    />
                  </g>
                );
              })}
              <polyline
                points={MOVING_AVERAGE}
                fill="none"
                strokeWidth="1.6"
                opacity="0.9"
                className="stroke-info"
              />
              <line
                x1="0"
                y1="42.5"
                x2="760"
                y2="42.5"
                strokeDasharray="4 4"
                strokeOpacity="0.6"
                className="stroke-up"
              />
            </svg>
            {/* phone: the order book and the order panel are left out; one Buy / Sell bar instead */}
            <div className="flex gap-3 p-4 md:hidden">
              <span className="flex-1 rounded-[10px] bg-up py-3 text-center text-[14px] font-bold text-ink">
                Buy
              </span>
              <span className="flex-1 rounded-[10px] bg-bg-3 py-3 text-center text-[14px] font-bold text-text-2">
                Sell
              </span>
            </div>
          </div>
          <div className="num flex-none basis-[190px] border-r border-line max-md:hidden">
            <div className="px-3 py-2.5 font-sans text-[11px] tracking-[0.16em] text-text-2">
              ORDER BOOK
            </div>
            <div className="text-[12px]">
              {ASKS.map(([price, size, bar]) => (
                <BookRow key={price} price={price} size={size} bar={bar} ask />
              ))}
              <div className="my-0.5 border-y border-line px-3 py-1.5 text-[16px] font-semibold text-up">
                67,420.50
              </div>
              {BIDS.map(([price, size, bar]) => (
                <BookRow key={price} price={price} size={size} bar={bar} />
              ))}
            </div>
          </div>
          <div className="flex flex-none basis-[230px] flex-col gap-2.5 p-3.5 max-md:hidden">
            <div className="flex overflow-hidden rounded-[10px] text-[13px] font-semibold">
              <span className="flex-1 bg-up py-2.5 text-center text-ink">Buy</span>
              <span className="flex-1 bg-bg-3 py-2.5 text-center text-text-2">Sell</span>
            </div>
            <div className="flex gap-4 text-[12px] text-text-2">
              <span className="border-b-2 border-accent pb-1 text-text-0">Market</span>
              <span>Limit</span>
            </div>
            <div className="num text-[12px] text-text-2">Available $10,000.00</div>
            <div className="num flex justify-between rounded-lg border border-line px-3 py-2.5 text-[13px]">
              <span className="text-text-2">Amount</span>
              <span>0.0010 BTC</span>
            </div>
            <div className="flex gap-1.5 text-[11px] text-text-2">
              {['25%', '50%', '100%'].map((p) => (
                <span key={p} className="flex-1 rounded-md border border-line py-1.5 text-center">
                  {p}
                </span>
              ))}
            </div>
            <div className="mt-1.5 rounded-[10px] bg-up py-3 text-center text-[14px] font-bold text-ink">
              Buy BTC
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Landing({ demo, simulated }: { demo: boolean; simulated: boolean }) {
  return (
    <main id="main" data-landing className="w-full flex-1 overflow-x-clip">
      <div
        aria-hidden="true"
        className="num flex overflow-hidden whitespace-nowrap border-b border-line py-2.5 text-[12px]"
      >
        {[...TICKER, ...TICKER].map(([symbol, , , price, change], i) => (
          <span key={`${symbol}-${String(i)}`} className="flex gap-2.5 px-[26px]">
            <span>{symbol}</span>
            <span className="text-text-2">{price}</span>
            <span className={tone(change)}>{change}</span>
          </span>
        ))}
      </div>

      <header className="pad-x flex h-[84px] items-center gap-8">
        <Link href="/" aria-label="Nandi home" className="flex items-center gap-2.5">
          <BrandMark size={38} />
          <span className="text-[34px] font-bold leading-none tracking-[-0.02em]">
            Nan<span className="text-accent">di</span>
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-1 gap-[30px] max-md:hidden">
          {NAV.map(([href, label]) => (
            <Link
              key={label}
              href={href}
              className="inline-flex min-h-6 items-center text-[15px] font-medium text-text-0"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex gap-2.5">
          <Link href="/login" className="btn btn-primary max-md:hidden">
            Login
          </Link>
          <Link href="/register" className="btn btn-primary">
            Sign Up
          </Link>
        </div>
      </header>

      <div className="glow-hero">
        <div className="pad-x flex min-h-[min(86vh,820px)] flex-wrap items-center">
          <div className="min-w-0 flex-[1_1_460px] py-10">
            <div className="inline-flex items-center gap-2.5 text-[15px] font-medium text-text-1">
              <ShieldIcon size={18} className="text-accent" />
              $10,000 virtual cash
            </div>
            <h1 className="mt-[18px] text-[clamp(34px,3.9vw,60px)] font-bold leading-[1.05] tracking-[-0.02em]">
              Trade like
              <br />
              it is real.
              <br />
              <span className="text-accent">Risk nothing.</span>
            </h1>
            <div className="mt-11 max-w-[320px]">
              <PrimaryCta demo={demo} />
            </div>
            <ul className="mt-10 flex flex-wrap gap-[30px] text-[14px] font-medium text-text-2">
              {['Live prices', 'Exact ledger', 'No sign-up'].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative flex min-w-0 flex-[1.15_1_480px] justify-center py-5">
            <div className="relative w-full max-w-[760px]">
              <div
                aria-hidden="true"
                className="statue-shadow absolute inset-x-[8%] bottom-[2%] h-[9%]"
              />
              <div
                aria-hidden="true"
                className="statue-glow absolute inset-x-[-4%] bottom-[6%] top-[10%]"
              />
              <Image
                src="/nandi-statue.webp"
                alt="Nandi, the sacred bull of Shiva, facing left"
                width={1280}
                height={795}
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="statue-img relative block h-auto w-full"
              />
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="accounted" className="glow-mid pt-[130px]" id="trade">
        <div className="pad-x mb-12 flex items-center gap-[18px]">
          <div aria-hidden="true" className="rule-l" />
          <div aria-hidden="true" className="diamond" />
          <h2
            id="accounted"
            className="text-center text-[clamp(26px,4vw,48px)] font-bold leading-tight tracking-[-0.02em]"
          >
            Every cent accounted for
          </h2>
          <div aria-hidden="true" className="diamond" />
          <div aria-hidden="true" className="rule-r" />
        </div>
        <div className="pad-x">
          <Terminal />
        </div>
        <p className="pad-x pt-2 text-right text-[12px] text-text-2">Sample data</p>
      </section>

      <div className="pad-x flex flex-wrap gap-6 pb-5 pt-[70px]">
        <section
          id="markets"
          aria-label="Live markets, sample data"
          className="glass-card flex min-w-0 flex-[1_1_440px] flex-col gap-1.5 p-9 max-md:p-6"
        >
          <ShieldPulse />
          <h3 className="mt-[18px] text-[24px] font-semibold">Live markets</h3>
          <p className="mb-[18px] text-[15px] text-text-2">
            Crypto, stocks and ETFs, priced in real time.
          </p>
          <ul>
            {MARKETS.map(([symbol, badge, name, price, change]) => (
              <li
                key={symbol}
                className="flex items-center gap-3.5 border-b border-line py-[13px] last:border-0"
              >
                <span
                  aria-hidden="true"
                  className="flex size-[34px] flex-none items-center justify-center rounded-full bg-text-0/10 text-[11px] font-bold text-accent"
                >
                  {badge}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="text-[15px] font-semibold">{symbol}</b>{' '}
                  <span className="text-[13px] text-text-2 max-[479px]:hidden">{name}</span>
                </span>
                <span className="num min-w-[92px] text-right text-[15px]">${price}</span>
                <span
                  className={`num min-w-[68px] text-right text-[14px] font-semibold ${tone(change)}`}
                >
                  {change}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-text-2">Sample data</p>
        </section>

        <section
          data-testid="example-ledger"
          aria-label="Exact ledger, sample data"
          className="glass-card flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 p-9 max-md:p-6"
        >
          <div>
            <ShieldIcon size={52} strokeWidth="1.5" className="text-accent" />
            <h3 id="ledger" className="mt-[18px] text-[24px] font-semibold">
              Exact ledger
            </h3>
            <p className="mt-1.5 text-[15px] text-text-2">Every trade balances to zero.</p>
          </div>
          <dl className="num mt-3.5 flex flex-col gap-3.5 text-[15px]">
            {(
              [
                ['CASH', '-90.14506501', 'text-down'],
                ['POSITION', '+90.05501000', 'text-up'],
                ['FEES', '+0.09005501', 'text-up'],
              ] as const
            ).map(([account, amount, colour]) => (
              <div key={account} className="flex justify-between gap-3">
                <dt className="text-text-2">{account}</dt>
                <dd className={colour}>{amount}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-line pt-3.5 font-semibold">
              <dt>SUM</dt>
              <dd>0.00000000</dd>
            </div>
          </dl>
          <span className="mt-auto self-start rounded-full bg-up-bg px-3.5 py-2 font-sans text-[12px] font-semibold tracking-[0.1em] text-up">
            BALANCED
          </span>
          <p className="text-[12px] text-text-2">Sample data</p>
        </section>
      </div>

      <section
        aria-labelledby="start"
        className="glow-end px-6 pb-[120px] pt-[150px] text-center max-md:pt-24"
      >
        <h2
          id="start"
          className="mb-11 text-[clamp(30px,3.6vw,52px)] font-bold leading-[1.05] tracking-[-0.02em]"
        >
          Start with <span className="text-accent">$10,000.</span>
        </h2>
        <div className="mx-auto max-w-[320px]">
          <PrimaryCta demo={demo} />
        </div>
      </section>

      <footer className="pad-x pb-9 text-[14px] text-text-2">
        <div className="flex flex-wrap justify-between gap-3">
          <p>Virtual money.{simulated ? ' Simulated prices.' : ''}</p>
          <Link
            href="/about"
            className="inline-flex min-h-6 items-center text-text-2 hover:text-text-0"
          >
            Terms
          </Link>
        </div>
        <p className="mt-3 max-w-[640px] text-[12px] leading-5">
          By creating an account or trying the demo you confirm you are an adult and accept the{' '}
          <Link href="/about" className="underline underline-offset-2">
            terms
          </Link>
          : virtual money, simulated prices, not recoverable after sign-out for demo accounts.
        </p>
      </footer>
    </main>
  );
}

function ShieldPulse() {
  return (
    <svg
      width="52"
      height="52"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="stroke-accent"
    >
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  );
}
