// The public home page for signed-out visitors (M12, D-120; made short and dense in M13 S6, D-136). Static content: no account
// data, no price, no request of its own except the demo button. Every claim is one docs/FACTS.md or the About page supports;
// claims about simulated prices or the demo button appear only when the server says they are true here. The example ledger
// entry is an illustration with its own label.
import Link from 'next/link';
import { LANDING_FACTS } from '../lib/landing-facts';
import { Brand } from './brand';
import { DemoButton } from './demo-button';
import { ExampleLedger } from './decor';
import { Faq } from './faq';
import { CheckCircleIcon, ShieldIcon } from './icons';
import { PfPanel } from './pf-panel';

const NAV = [
  ['#order-types', 'Order types'],
  ['#ledger', 'How it works'],
  ['#trust', 'Trust'],
  ['/about', 'About'],
] as const;

function Item({ title, children }: { title: string; children: string }) {
  return (
    <div className="border-b border-line-soft px-3 py-2 last:border-0">
      <dt className="font-semibold text-text-0">{title}</dt>
      <dd className="text-text-2">{children}</dd>
    </div>
  );
}

export function Landing({ demo, simulated }: { demo: boolean; simulated: boolean }) {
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
    <main id="main" data-landing className="w-full flex-1">
      <div className="mx-auto w-full max-w-[1440px] px-2 md:px-4">
        <header className="flex h-12 items-center justify-between gap-3 border-b border-line">
          <div className="flex items-center gap-6">
            <Link href="/" aria-label="VANTAGE home">
              <Brand wordClass="max-[379px]:hidden" />
            </Link>
            <nav aria-label="Main" className="flex gap-1 max-lg:hidden">
              {NAV.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  className="inline-flex min-h-6 items-center px-2 text-[13px] text-text-2 hover:text-text-0"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost btn-sm">
              Log in
            </Link>
            <Link href="/register" className="btn btn-ghost btn-sm">
              Sign up
            </Link>
          </div>
        </header>

        <section
          aria-labelledby="hero-title"
          className="grid gap-2 py-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:py-4"
        >
          <div className="flex flex-col justify-center px-1 py-2 lg:px-4 lg:py-6">
            <p className="lbl inline-flex items-center gap-2 !text-accent">
              <ShieldIcon size={14} />
              Exact ledger · every cent accounted for
            </p>
            <h1
              id="hero-title"
              className="mt-3 text-[38px] font-semibold leading-[1.04] tracking-[-0.03em] text-text-0 md:text-[52px]"
            >
              Practise trading.
              <br />
              <span className="text-accent">Risk nothing.</span>
            </h1>
            <p className="mt-3 max-w-[520px] text-[15px] leading-6 text-text-2">
              Start with $10,000 of virtual cash and trade crypto, stocks and ETFs at market and
              limit prices. Every trade is posted to an exact, auditable ledger.
            </p>
            <div className="mt-5 max-w-[440px]">
              {demo ? (
                <DemoButton enabled />
              ) : (
                <div className="flex gap-2">
                  <Link href="/register" className="btn btn-primary btn-lg shine flex-1">
                    Create account
                  </Link>
                  <Link href="/login" className="btn btn-ghost btn-lg">
                    Log in
                  </Link>
                </div>
              )}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-2">
              {heroTicks.map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckCircleIcon size={14} className="text-up" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <PfPanel n={1} id="ledger" title="How it works: the ledger" meta="Illustration">
            <div className="px-3 py-3">
              <figure className="m-0">
                <div className="well px-3 py-2">
                  <ExampleLedger />
                </div>
                <figcaption className="mt-2 text-[12px] leading-5 text-text-2">
                  An illustration of one trade. Reconcile compares balances with their entries with
                  zero tolerance: any difference fails the check.
                </figcaption>
              </figure>
              <p className="mt-3 max-w-[520px] text-[13px] leading-5 text-text-1">
                Every trade is a ledger transaction whose entries sum to zero. Entries are
                append-only, enforced inside the database, and a reconcile check verifies every
                balance against them.
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-[13px] text-text-1">
                {[
                  'A retried order is never filled twice',
                  '50 parallel buys on one account: no overspend',
                  'Partial sales add back to the exact cost',
                ].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <CheckCircleIcon size={14} className="shrink-0 text-up" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </PfPanel>
        </section>

        <section aria-label="In figures" className="border-y border-line bg-bg-1">
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            {(
              [
                [LANDING_FACTS.startingCash, 'virtual cash to start'],
                [LANDING_FACTS.decimals, 'exact decimals for money, no floats'],
                [
                  LANDING_FACTS.unitTests,
                  `unit tests, plus ${LANDING_FACTS.integrationTests} integration and ${LANDING_FACTS.e2eTests} end-to-end`,
                ],
                [LANDING_FACTS.realOrders, 'real orders, ever'],
              ] as const
            ).map(([figure, label]) => (
              <div key={label} className="stat-cell flex items-baseline gap-2 px-3 py-2">
                <dd className="num order-1 whitespace-nowrap text-[20px] font-semibold text-text-0">
                  {figure}
                </dd>
                <dt className="order-2 text-[12px] text-text-2">{label}</dt>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid gap-2 bg-gap pt-2 md:grid-cols-2 lg:grid-cols-3">
          <PfPanel n={2} id="order-types" title="Order types" meta="Simulated">
            <dl className="text-[13px] leading-5">
              <Item title="Market orders">
                Fill at once at the current simulated ask or bid plus a modelled slippage. The
                server sets the price, never the browser.
              </Item>
              <Item title="Limit orders">
                Reserve cash, wait for a price, fill when the quote crosses. Cancel or expire and
                the exact reserve comes back.
              </Item>
              <Item title="Live portfolio">
                Equity, cash, positions and unrealised P&amp;L, read in one consistent snapshot even
                while orders are filling.
              </Item>
              <Item title="Order book view">
                A synthetic depth ladder around the quote, clearly marked informational. Your own
                resting orders are shown on it.
              </Item>
            </dl>
          </PfPanel>

          <PfPanel n={3} id="trust" title="Built to be trusted" meta="Tested, with proof">
            <dl className="text-[13px] leading-5">
              <Item title="Secure by default">
                Argon2id password hashing, httpOnly session cookies, a strict content security
                policy and rate limits.
              </Item>
              <Item title="Tested, with proof">
                1,000 cancel-versus-fill races, each with exactly one outcome. 50 parallel buys,
                zero overspend.
              </Item>
              <Item title="Honest labels">
                {simulated
                  ? 'Prices are simulated and marked SIM. No real money, no real orders.'
                  : 'Every price names its source. No real money, no real orders.'}
              </Item>
            </dl>
          </PfPanel>

          <PfPanel
            n={4}
            id="faq"
            title="Questions, answered"
            className="md:col-span-2 lg:col-span-1"
          >
            <Faq items={questions} />
          </PfPanel>
        </div>

        <footer className="mt-2 flex flex-col gap-3 border-t border-line-strong py-3 md:flex-row md:items-start md:justify-between">
          <div className="md:max-w-[640px]">
            <Brand size={14} />
            <p className="mt-2 text-[12px] leading-5 text-text-3">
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
          <nav aria-label="Project" className="flex gap-4 text-[13px]">
            <Link
              href="/about"
              className="inline-flex min-h-6 items-center text-text-2 hover:text-text-0"
            >
              About
            </Link>
            <Link
              href="/third-party-notices"
              className="inline-flex min-h-6 items-center text-text-2 hover:text-text-0"
            >
              Third-party notices
            </Link>
            <Link
              href="#trust"
              className="inline-flex min-h-6 items-center text-text-2 hover:text-text-0"
            >
              How it is tested
            </Link>
          </nav>
        </footer>
      </div>
    </main>
  );
}
