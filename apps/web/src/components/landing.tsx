// The public home page for signed-out visitors (D-120; rebuilt for Nandi, M15, D-143, after docs/design/m15/landing.html).
// Everything below the buttons is a static picture of the product with SAMPLE numbers, each card marked "Sample data": no
// account data, no price from the API, no arithmetic. The only request of its own is the demo button's. Claims about simulated
// prices appear only when the server says they are true here.
import Link from 'next/link';
import { cormorant } from '../app/display-font';
// TODO (licence): the statue photo is a PLACEHOLDER from a retail product listing. Replace it with an owned or licensed image
// before the site is shared widely: docs/STATUE_LICENCE_TODO.md.
import avif480 from '../assets/nandi/statue-480.avif';
import avif700 from '../assets/nandi/statue-700.avif';
import avif900 from '../assets/nandi/statue-900.avif';
import webp480 from '../assets/nandi/statue-480.webp';
import webp700 from '../assets/nandi/statue-700.webp';
import webp900 from '../assets/nandi/statue-900.webp';
import { BrandMark } from './brand';
import { DemoButton } from './demo-button';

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

const MARKETS = [
  ['popular', 'Popular', [BTC, ETH, SOL, NVDA, AAPL]],
  ['crypto', 'Crypto', [BTC, ETH, SOL]],
  ['stocks', 'Stocks', [NVDA, AAPL, TSLA, MSFT, SPY]],
] as const;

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

const LINE =
  '0,184 46,168 92,176 138,142 184,152 230,118 276,130 322,92 368,104 414,72 460,82 506,50 552,60 598,30 640,20';

const tone = (change: string) => (change.startsWith('-') ? 'text-down' : 'text-up');

const srcSet = (files: ReadonlyArray<{ src: string }>) =>
  files.map((f, i) => `${f.src} ${['480w', '700w', '900w'][i] ?? ''}`).join(', ');
const SIZES = '(min-width: 1024px) 640px, calc(100vw - 32px)';

/** One picture of the statue. The reflection uses the same files, so it costs no second download. */
function Statue({ reflection = false }: { reflection?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet([avif480, avif700, avif900])} sizes={SIZES} />
      <source type="image/webp" srcSet={srcSet([webp480, webp700, webp900])} sizes={SIZES} />
      {/* not next/image: image optimisation is off so that `sharp` is never shipped (D-116) */}
      <img
        src={webp700.src}
        width={900}
        height={620}
        alt={reflection ? '' : 'Nandi, a brass bull statue with a Shivling on its saddle cloth'}
        aria-hidden={reflection ? true : undefined}
        fetchPriority={reflection ? 'auto' : 'high'}
        className={reflection ? 'statue-reflection' : 'statue'}
      />
    </picture>
  );
}

function CardHead({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[12px] font-medium uppercase tracking-[0.2em] text-text-3">{title}</h2>
      <span className="text-[12px] text-text-3">Sample data</span>
    </div>
  );
}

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

export function Landing({ demo, simulated }: { demo: boolean; simulated: boolean }) {
  return (
    <main id="main" data-landing className={`${cormorant.variable} w-full flex-1 overflow-x-clip`}>
      <div
        aria-hidden="true"
        className="num flex overflow-hidden whitespace-nowrap border-b border-line py-2.5 text-[12px]"
      >
        {TICKER.map(([symbol, , , price, change]) => (
          <span key={symbol} className="flex gap-2.5 border-r border-line px-6">
            <span className="text-text-0">{symbol}</span>
            <span className="text-text-3">{price}</span>
            <span className={tone(change)}>{change}</span>
          </span>
        ))}
      </div>

      <header className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-5 md:px-10">
        <Link href="/" aria-label="Nandi home" className="flex items-center gap-3">
          <BrandMark size={28} />
          <span className="font-display text-[28px] font-semibold leading-none tracking-[0.22em] text-accent">
            NANDI
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-1 gap-7 max-md:order-last max-md:w-full">
          {NAV.map(([href, label]) => (
            <Link
              key={label}
              href={href}
              className="inline-flex min-h-6 items-center text-[14px] font-medium text-text-1 hover:text-text-0"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex gap-2.5">
          <Link href="/login" className="btn btn-outline btn-sm">
            Log in
          </Link>
          <Link href="/register" className="btn btn-primary btn-sm">
            Sign up
          </Link>
        </div>
      </header>

      <div className="hero-glow">
        <div className="mx-auto grid max-w-[1240px] items-center gap-4 px-4 md:px-10 lg:min-h-[640px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="relative z-[2] min-w-0 pt-6 lg:py-10">
            <h1 aria-label="$10,000 to trade. Zero risk.">
              <span className="champagne-text block text-[clamp(64px,19vw,132px)] font-bold leading-none tracking-[-0.045em] lg:text-[clamp(88px,9.4vw,132px)]">
                $10,000
              </span>
              <span className="mt-2 block font-display text-[clamp(46px,13vw,88px)] font-semibold leading-[0.98] tracking-[-0.01em] text-text-0">
                To trade.
                <br />
                <em className="text-accent">Zero risk.</em>
              </span>
            </h1>
            <div className="mt-8 flex flex-wrap items-start gap-3.5 lg:mt-12">
              {demo ? (
                <>
                  <DemoButton enabled variant="hero" className="max-w-[280px]" />
                  <Link href="/login" className="btn btn-outline btn-xl">
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/register" className="btn btn-primary btn-xl">
                    Create account
                  </Link>
                  <Link href="/login" className="btn btn-outline btn-xl">
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className="relative z-[1] mx-auto w-full min-w-0 max-w-[640px] pt-4">
            <Statue />
            <div aria-hidden="true" className="statue-floor">
              <Statue reflection />
            </div>
          </div>
        </div>
        <div aria-hidden="true" className="gold-rule" />
      </div>

      <div className="mx-auto mt-9 grid max-w-[1240px] gap-5 px-4 md:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section
          id="markets"
          aria-label="Markets, sample data"
          className="card mk px-5 py-5 md:px-7"
        >
          <CardHead title="Markets" />
          <fieldset className="mt-3 flex gap-6 border-b border-line">
            <legend className="sr-only">Sample market list</legend>
            {MARKETS.map(([key, label], i) => (
              <span key={key} className="flex">
                <input
                  type="radio"
                  name="sample-market"
                  id={`mk-${key}`}
                  defaultChecked={i === 0}
                  className="sr-only"
                />
                <label htmlFor={`mk-${key}`} className="mk-tab">
                  {label}
                </label>
              </span>
            ))}
          </fieldset>
          {MARKETS.map(([key, , rows]) => (
            <ul key={key} data-list={key}>
              {rows.map(([symbol, badge, name, price, change]) => (
                <li
                  key={symbol}
                  className="flex items-center gap-3 border-b border-line py-3.5 last:border-0"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-9 flex-none items-center justify-center rounded-full border border-[color:var(--pill-line)] text-[11px] font-semibold text-accent"
                  >
                    {badge}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <b className="text-[15px] font-semibold text-text-0">{symbol}</b>{' '}
                    <span className="text-[13px] text-text-3 max-[479px]:hidden">{name}</span>
                  </span>
                  <span className="num text-right text-[14px] text-text-0">${price}</span>
                  <span
                    className={`num w-[68px] text-right text-[14px] font-semibold ${tone(change)}`}
                  >
                    {change}
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </section>

        <section
          aria-label="Price chart, sample data"
          className="card flex flex-col px-5 py-5 md:px-7"
        >
          <CardHead title="BTC-USD" />
          <p className="mt-4 flex flex-wrap items-baseline gap-x-4 leading-none">
            <span className="num text-[clamp(34px,9vw,56px)] font-semibold tracking-[-0.03em] text-text-0">
              67,420.50
            </span>
            <span className="num text-[15px] font-semibold text-up">+2.14%</span>
          </p>
          <svg
            viewBox="0 0 640 220"
            className="mt-auto block h-auto w-full"
            role="img"
            aria-label="Rising price chart, sample data"
          >
            <defs>
              <linearGradient id="hero-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopOpacity="0.22" className="[stop-color:var(--accent)]" />
                <stop offset="1" stopOpacity="0" className="[stop-color:var(--accent)]" />
              </linearGradient>
            </defs>
            <path d={`M${LINE.replaceAll(' ', ' L')} L640,220 L0,220Z`} fill="url(#hero-area)" />
            <polyline
              points={LINE}
              fill="none"
              strokeWidth="2.5"
              strokeLinejoin="round"
              className="stroke-accent"
            />
          </svg>
        </section>
      </div>

      <div className="mx-auto mt-5 grid max-w-[1240px] gap-5 px-4 md:grid-cols-2 md:px-10">
        <section id="trade" aria-label="Order book, sample data" className="card py-5">
          <div className="px-5 pb-3">
            <CardHead title="Order book" />
          </div>
          <div className="num text-[13px]">
            {ASKS.map(([price, size, bar]) => (
              <BookRow key={price} price={price} size={size} bar={bar} ask />
            ))}
            <div className="border-y border-line px-5 py-2.5 text-[20px] font-semibold text-text-0">
              67,420.50
            </div>
            {BIDS.map(([price, size, bar]) => (
              <BookRow key={price} price={price} size={size} bar={bar} />
            ))}
          </div>
        </section>

        <section
          id="ledger"
          data-testid="example-ledger"
          aria-label="Ledger entry, sample data"
          className="card flex flex-col gap-4 px-5 py-5 md:px-7"
        >
          <CardHead title="Ledger" />
          <dl className="num flex flex-col gap-4 text-[15px]">
            {(
              [
                ['CASH', '-90.14506501', 'text-down'],
                ['POSITION', '+90.05501000', 'text-up'],
                ['FEES', '+0.09005501', 'text-up'],
              ] as const
            ).map(([account, amount, colour]) => (
              <div key={account} className="flex justify-between gap-3">
                <dt className="text-text-3">{account}</dt>
                <dd className={colour}>{amount}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-line pt-4 font-semibold text-text-0">
              <dt>SUM</dt>
              <dd>0.00000000</dd>
            </div>
          </dl>
          <span className="mt-auto self-start rounded-full border border-up-line px-3.5 py-1.5 text-[12px] font-semibold tracking-[0.12em] text-up">
            BALANCED
          </span>
        </section>
      </div>

      <footer className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-3 px-4 py-10 text-[14px] text-text-3 md:px-10">
        <p>Virtual money.{simulated ? ' Simulated prices.' : ''}</p>
        <Link
          href="/about"
          className="inline-flex min-h-6 items-center text-text-3 hover:text-text-0"
        >
          Terms
        </Link>
      </footer>
    </main>
  );
}
