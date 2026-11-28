// The public home page for signed-out visitors (M12, D-120). Static content: no account data, no price, no request of its
// own. Every claim is one docs/FACTS.md or the About page supports; claims about simulated prices or the demo button
// appear only when the server says they are true here. The terminal picture is a drawing without numbers.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LANDING_FACTS } from '../lib/landing-facts';
import { Brand } from './brand';
import { ExampleLedger } from './decor';
import { Faq } from './faq';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  InfoIcon,
  LadderIcon,
  LayoutIcon,
  LockIcon,
  ShieldIcon,
  TrendIcon,
} from './icons';

const NAV = [
  ['#order-types', 'Order types'],
  ['#ledger', 'How it works'],
  ['#trust', 'Trust'],
  ['/about', 'About'],
] as const;

/** A grey bar where a real screen would show a figure. */
function Bar({ className }: { className: string }) {
  return <span className={`block h-1.5 rounded-full bg-line-strong ${className}`} />;
}

/** The tilted terminal: an illustration made of boxes and one drawn line. Hidden from assistive technology. */
function Mockup() {
  return (
    <div aria-hidden="true" className="floaty select-none" data-testid="landing-mockup">
      <div className="tilt flex h-[470px] w-[740px] flex-col overflow-hidden rounded-[20px] border border-line-strong bg-bg-1">
        <div className="flex h-10 items-center gap-[7px] border-b border-line px-3.5">
          <span className="size-[9px] rounded-full bg-loss opacity-80" />
          <span className="size-[9px] rounded-full bg-warn opacity-80" />
          <span className="size-[9px] rounded-full bg-gain opacity-80" />
          <span className="ml-3.5 text-[11px] font-bold tracking-[0.14em] text-text-2">
            VANTAGE TERMINAL
          </span>
          <span className="sim-badge ml-auto !px-2 !py-0.5 !text-[10px]">SIM · ILLUSTRATION</span>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="flex w-[150px] flex-col gap-1.5 border-r border-line p-3">
            {['BTC-USD', 'ETH-USD', 'SOL-USD', 'AAPL', 'NVDA'].map((s, i) => (
              <span
                key={s}
                className={`flex items-center justify-between rounded-[9px] px-2.5 py-2.5 text-[11px] font-semibold text-text-0 ${i === 0 ? 'border-l-[3px] border-accent bg-bg-2' : ''}`}
              >
                {s}
                <Bar className={`w-7 ${i === 2 ? '!bg-down-bg' : '!bg-up-line'}`} />
              </span>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col px-4 py-3.5">
            <span className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-text-0">BTC-USD</span>
              <Bar className="!h-4 w-28" />
            </span>
            <svg viewBox="0 0 400 220" preserveAspectRatio="none" className="mt-2 w-full flex-1">
              <defs>
                <linearGradient id="mock-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" className="[stop-color:var(--chart-up-top)]" />
                  <stop offset="1" className="[stop-color:var(--chart-clear)]" />
                </linearGradient>
              </defs>
              <path d="M0 55H400M0 110H400M0 165H400" className="stroke-line" fill="none" />
              <polygon
                fill="url(#mock-area)"
                points="0,160 25,152 50,158 75,140 100,146 125,128 150,134 175,112 200,120 225,98 250,108 275,84 300,92 325,66 350,74 375,52 400,56 400,220 0,220"
              />
              <polyline
                fill="none"
                className="stroke-gain"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                points="0,160 25,152 50,158 75,140 100,146 125,128 150,134 175,112 200,120 225,98 250,108 275,84 300,92 325,66 350,74 375,52 400,56"
              />
            </svg>
          </div>
          <div className="flex w-[190px] flex-col gap-2.5 border-l border-line p-3">
            <span className="seg">
              <span className="seg-item !min-h-7 !text-[11px]" data-on="true" data-tone="gain">
                Buy
              </span>
              <span className="seg-item !min-h-7 !text-[11px]">Sell</span>
            </span>
            <span className="well flex items-center justify-between px-2.5 py-3">
              <Bar className="w-14" />
              <span className="text-[10px] text-text-3">BTC</span>
            </span>
            {['w-16', 'w-12', 'w-14'].map((w) => (
              <span key={w} className="flex justify-between">
                <Bar className="w-10" />
                <Bar className={w} />
              </span>
            ))}
            <span className="btn btn-buy btn-sm mt-auto">Buy BTC-USD</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="section-title text-[28px] font-semibold tracking-[-0.03em] text-text-0 md:text-[40px]"
    >
      <i aria-hidden="true" />
      {children}
      <i aria-hidden="true" />
    </h2>
  );
}

function Feature({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="feature-card p-6 md:p-8">
      <span aria-hidden="true" className="icon-tile">
        {icon}
      </span>
      <h3 className="mt-5 text-[19px] font-semibold text-text-0">{title}</h3>
      <p className="mt-2 text-[14px] leading-6 text-text-2">{children}</p>
    </li>
  );
}

export function Landing({ demo, simulated }: { demo: boolean; simulated: boolean }) {
  const primaryHref = demo ? '/login' : '/register';
  const primaryText = demo ? 'Try the demo' : 'Create account';
  const heroTicks = [
    'Virtual money only',
    ...(demo ? ['No sign-up for the demo'] : []),
    ...(simulated ? ['Prices labelled SIM'] : []),
  ];
  const questions = [
    {
      q: 'Is this real money?',
      a: 'No. Every balance is virtual and every order is simulated. Nothing connects to a broker or an exchange.',
    },
    {
      q: 'Where do the prices come from?',
      a: simulated
        ? 'From a seeded, deterministic generator that is part of this project. They are labelled SIM, they are not real quotes, and they say nothing about real markets.'
        : 'Each instrument names its price source next to the price. Nothing here is a real order.',
    },
    {
      q: 'What if I click Buy twice?',
      a: 'Every order carries an idempotency key, so a retry or a double click places one order, not two.',
    },
    {
      q: 'How does a limit order reserve cash?',
      a: 'When a limit buy is accepted, the cash it needs is held back and cannot be spent elsewhere. It is used when the order fills, and the exact amount comes back if you cancel it or it expires.',
    },
  ];
  return (
    <main id="main" data-landing className="relative w-full flex-1 overflow-hidden">
      {/* ambience: two soft radial lights, a few stars and a faint grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1000px] overflow-hidden"
      >
        <div className="aurora aurora-a aurora-drift" />
        <div className="aurora aurora-b aurora-drift-rev" />
        <div className="stars absolute inset-0" />
        <div className="grid-texture grid-texture-hero absolute inset-0" />
      </div>

      <div className="relative mx-auto w-full max-w-[1440px] px-5 md:px-10 xl:px-[72px]">
        <header className="flex h-[76px] items-center justify-between gap-3">
          <div className="flex items-center gap-9">
            <Link href="/" aria-label="VANTAGE home">
              <Brand wordClass="max-[379px]:hidden" />
            </Link>
            <nav aria-label="Main" className="flex gap-0.5 max-lg:hidden">
              {NAV.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded-md px-3 py-2 text-[14px] font-medium text-text-2 hover:bg-bg-2 hover:text-text-0"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/login" className="btn btn-ghost !rounded-full !px-4">
              Log in
            </Link>
            <Link href="/register" className="btn btn-primary shine !rounded-full">
              Sign up
            </Link>
          </div>
        </header>

        <section
          aria-labelledby="hero-title"
          className="relative pb-16 pt-10 lg:min-h-[700px] lg:pt-20"
        >
          <div className="fade-up relative z-[2] max-w-[600px]">
            <p className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-wash px-3.5 py-1.5 text-[12px] font-medium text-text-1">
              <ShieldIcon size={14} className="text-up" />
              Exact ledger · every cent accounted for
            </p>
            <h1
              id="hero-title"
              className="mt-6 text-[48px] font-semibold leading-none tracking-[-0.045em] text-text-0 md:text-[64px] xl:text-[76px]"
            >
              Practise
              <br />
              trading.
              <br />
              <span className="grad-text">Risk nothing.</span>
            </h1>
            <p className="mt-6 max-w-[500px] text-[17px] leading-[1.6] text-text-2 md:text-[18px]">
              Start with $10,000 of virtual cash and trade crypto, stocks and ETFs at market and
              limit prices. Every trade is posted to an exact, auditable ledger.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={primaryHref}
                className="btn btn-primary shine !min-h-14 !rounded-[14px] !px-7 !text-[16px]"
              >
                {primaryText}
                <ArrowRightIcon size={18} />
              </Link>
              {demo ? (
                <Link
                  href="/register"
                  className="btn btn-ghost !min-h-14 !rounded-[14px] !px-6 !text-[16px]"
                >
                  Create account
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="btn btn-ghost !min-h-14 !rounded-[14px] !px-6 !text-[16px]"
                >
                  Log in
                </Link>
              )}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-text-2">
              {heroTicks.map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircleIcon className="text-up" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="mockup-slot">
            <Mockup />
          </div>
        </section>

        <section aria-label="In figures" className="stats-strip">
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            {(
              [
                [LANDING_FACTS.startingCash, 'virtual cash to start'],
                [LANDING_FACTS.decimals, 'exact decimals for money, no floats'],
                [
                  LANDING_FACTS.unitTests,
                  `unit tests, plus ${LANDING_FACTS.integrationTests} integration`,
                ],
                [LANDING_FACTS.realOrders, 'real orders, ever'],
              ] as const
            ).map(([figure, label]) => (
              <div key={label} className="stat-cell flex flex-col px-5 py-6 md:px-8">
                <dt className="order-2 mt-1 text-[13px] text-text-2">{label}</dt>
                <dd className="num text-[28px] font-semibold leading-10 tracking-[-0.03em] text-text-0 md:text-[34px]">
                  {figure}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="order-types" aria-labelledby="orders-heading" className="pt-24 md:pt-[120px]">
          <SectionTitle id="orders-heading">Built for every kind of order</SectionTitle>
          <p className="mt-4 text-center text-[16px] text-text-2">
            Market, limit, reserved cash and a live portfolio, all on one exact ledger.
          </p>
          <ul className="mt-12 grid gap-4 md:grid-cols-2 md:gap-6">
            <Feature icon={<TrendIcon size={26} />} title="Market orders">
              Fill at once at the current simulated ask or bid plus a modelled slippage. The server
              sets the price, never the browser.
            </Feature>
            <Feature icon={<ClockIcon size={26} />} title="Limit orders">
              Reserve cash, wait for a price, fill when the quote crosses. Cancel or expire and the
              exact reserve comes back.
            </Feature>
            <Feature icon={<LayoutIcon size={26} />} title="Live portfolio">
              Equity, cash, positions and unrealised P&amp;L, read in one consistent snapshot even
              while orders are filling.
            </Feature>
            <Feature icon={<LadderIcon size={26} />} title="Order book view">
              A synthetic depth ladder around the quote, clearly marked informational. Your own
              resting orders are shown on it.
            </Feature>
          </ul>
        </section>

        <section
          id="ledger"
          aria-labelledby="ledger-heading"
          className="flex flex-col gap-10 pt-24 md:pt-[130px] lg:flex-row lg:items-center lg:gap-16"
        >
          <div className="flex-1">
            <p className="lbl !text-accent-hi">The ledger</p>
            <h2
              id="ledger-heading"
              className="mt-3 text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-text-0 md:text-[44px]"
            >
              Money that always
              <br />
              adds up.
            </h2>
            <p className="mt-5 max-w-[480px] text-[16px] leading-7 text-text-2">
              Every trade is a ledger transaction whose entries sum to zero. Entries are
              append-only, enforced inside the database, and a reconcile check verifies every
              balance against them.
            </p>
            <ul className="mt-7 flex flex-col gap-3.5 text-[14px] text-text-1">
              {[
                'A retried order is never filled twice',
                '50 parallel buys on one account: no overspend',
                'Partial sales add back to the exact cost',
              ].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <CheckCircleIcon size={18} className="shrink-0 text-up" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative w-full lg:w-[560px]">
            <div aria-hidden="true" className="aurora-card absolute -inset-8" />
            <figure className="glass relative m-0 p-6 md:px-[26px]">
              <ExampleLedger large />
              <figcaption className="well mt-6 px-3.5 py-3 text-[12px] leading-5 text-text-2">
                An illustration of one trade. Reconcile compares balances with their entries with
                zero tolerance: any difference fails the check.
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="trust" aria-labelledby="trust-heading" className="pt-24 md:pt-[140px]">
          <SectionTitle id="trust-heading">Built to be trusted</SectionTitle>
          <ul className="mt-12 grid gap-4 md:grid-cols-3 md:gap-6">
            <Feature icon={<LockIcon size={26} />} title="Secure by default">
              Argon2id password hashing, httpOnly session cookies, a strict content security policy
              and rate limits.
            </Feature>
            <Feature icon={<CheckIcon size={26} />} title="Tested, with proof">
              1,000 cancel-versus-fill races, each with exactly one outcome. 50 parallel buys, zero
              overspend.
            </Feature>
            <Feature icon={<InfoIcon size={26} />} title="Honest labels">
              {simulated
                ? 'Prices are simulated and marked SIM. No real money, no real orders.'
                : 'Every price names its source. No real money, no real orders.'}
            </Feature>
          </ul>
        </section>

        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="flex flex-col gap-8 pt-24 md:pt-[130px] lg:flex-row lg:gap-20"
        >
          <div className="lg:w-[360px]">
            <p className="lbl !text-accent-hi">FAQ</p>
            <h2
              id="faq-heading"
              className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-text-0 md:text-[40px]"
            >
              Questions, answered.
            </h2>
          </div>
          <Faq items={questions} />
        </section>

        <section
          aria-labelledby="cta-heading"
          className="cta-band mt-24 flex flex-col items-start justify-between gap-8 px-6 py-12 md:mt-[130px] md:flex-row md:items-center md:px-16 md:py-16"
        >
          <h2
            id="cta-heading"
            className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-text-0 md:text-[42px]"
          >
            Start with $10,000.
            <br />
            Risk nothing.
          </h2>
          <Link
            href={primaryHref}
            className="btn btn-white shine !min-h-[58px] !rounded-[14px] !px-8 !text-[16px]"
          >
            {primaryText}
            <ArrowRightIcon size={18} />
          </Link>
        </section>

        <footer className="mt-20 flex flex-col gap-10 border-t border-line-strong py-9 pb-12 md:flex-row md:gap-20">
          <div className="md:w-[360px]">
            <Brand size={24} />
            <p className="mt-3.5 text-[12px] leading-5 text-text-3">
              Virtual money, not real trading. VANTAGE is a trading simulator for practice, not a
              brokerage.{simulated ? ' Prices are simulated.' : ''} Charts by lightweight-charts (
              <a
                href="https://www.tradingview.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                TradingView
              </a>
              ).
            </p>
          </div>
          <nav aria-label="Product" className="flex flex-col items-start gap-2.5 text-[13px]">
            <span className="lbl">Product</span>
            <Link href="/login" className="text-text-2 hover:text-text-0">
              Terminal
            </Link>
            <Link href="/login" className="text-text-2 hover:text-text-0">
              Portfolio
            </Link>
            <Link href="#order-types" className="text-text-2 hover:text-text-0">
              Order types
            </Link>
          </nav>
          <nav aria-label="Project" className="flex flex-col items-start gap-2.5 text-[13px]">
            <span className="lbl">Project</span>
            <Link href="/about" className="text-text-2 hover:text-text-0">
              About
            </Link>
            <Link href="/third-party-notices" className="text-text-2 hover:text-text-0">
              Third-party notices
            </Link>
            <Link href="#trust" className="text-text-2 hover:text-text-0">
              How it is tested
            </Link>
          </nav>
        </footer>
      </div>
    </main>
  );
}
