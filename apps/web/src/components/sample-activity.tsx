'use client';

// "Add sample activity" (M11 T5, D-118): a clearly labelled SECONDARY action for a temporary demo account, shown only when the
// server turned the demo on (DEMO_ACCOUNTS=on) and the account is a demo account. Progress is shown per order, a rejection is shown
// honestly, and a second click is impossible (the button is replaced) and harmless (the checks refuse and the keys replay).
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { runSampleActivity, sampleFlagKey } from '../lib/sample-activity';
import type { SampleOutcome, SampleStepView } from '../lib/sample-activity';
import { Alert } from './ui';

const MARK: Record<SampleStepView['state'], string> = {
  pending: '○',
  running: '…',
  filled: '✓',
  resting: '●',
  rejected: '✕',
  failed: '✕',
};

function readFlag(accountId: string): boolean {
  try {
    return window.localStorage.getItem(sampleFlagKey(accountId)) === '1';
  } catch {
    return false;
  }
}
function writeFlag(accountId: string): void {
  try {
    window.localStorage.setItem(sampleFlagKey(accountId), '1');
  } catch {
    /* storage blocked: the server-side checks still prevent a duplicate */
  }
}

const ABOUT_SAMPLE =
  'Add a few small orders to this demo account: a fractional BTC-USD buy, a partial sell, a resting limit buy below the market and a resting limit sell above your cost (and a stock buy when the stock market is open). They are placed with your own session through the normal order API, so they are real orders in this account with real timestamps.';

/** The demo account's first-run bar: one line and its actions. Rendered on the server so nothing moves when it loads. */
export function SampleActivity({ accountId, welcome }: { accountId: string; welcome: boolean }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<readonly SampleStepView[]>([]);
  const [outcome, setOutcome] = useState<SampleOutcome | null>(null);

  useEffect(() => {
    setCreated(readFlag(accountId));
    setReady(true);
  }, [accountId]);

  async function go(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setOutcome(null);
    const r = await runSampleActivity(accountId, setSteps);
    setOutcome(r);
    setBusy(false);
    if (r.placed > 0) {
      writeFlag(accountId);
      setCreated(true);
      router.refresh();
    }
  }

  if (ready && created && !welcome && steps.length === 0 && outcome === null)
    return (
      <section aria-label="Sample activity" data-testid="sample-activity">
        <p data-testid="sample-label" className="pill pill-neutral">
          Sample activity created by the demo button
        </p>
      </section>
    );
  return (
    <section aria-label="Welcome" data-testid="sample-activity" className="pn">
      <div
        className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-l-accent px-3 py-1"
        data-testid={welcome ? 'demo-welcome' : undefined}
      >
        {welcome ? (
          <p className="mr-auto text-text-0">
            Welcome to your demo account. It holds $10,000 of virtual money.
          </p>
        ) : (
          <span className="mr-auto" />
        )}
        {welcome ? (
          <Link
            href="/instruments/AAPL"
            data-testid="demo-welcome-watchlist"
            className="btn btn-primary btn-sm"
          >
            Start trading
          </Link>
        ) : null}
        {created ? (
          <p data-testid="sample-label" className="pill pill-neutral">
            Sample activity created by the demo button
          </p>
        ) : (
          <>
            <button
              type="button"
              data-testid="sample-activity-button"
              disabled={busy || !ready}
              aria-busy={busy}
              aria-describedby="sample-about"
              title={ABOUT_SAMPLE}
              onClick={() => void go()}
              className="btn btn-ghost btn-sm"
            >
              {busy ? 'Adding sample activity…' : 'Add sample activity'}
            </button>
            <span id="sample-about" className="sr-only">
              {ABOUT_SAMPLE}
            </span>
          </>
        )}
        {welcome ? (
          <Link href="/about" data-testid="demo-welcome-about" className="btn btn-ghost btn-sm">
            How it works
          </Link>
        ) : null}
      </div>
      {steps.length === 0 ? null : (
        <ol
          data-testid="sample-progress"
          aria-label="Sample activity progress"
          className="space-y-1 px-3 py-2 text-[13px]"
        >
          {steps.map((s) => (
            <li key={s.id} data-step={s.id} data-state={s.state} className="text-text-1">
              <span aria-hidden="true" className="mr-2">
                {MARK[s.state]}
              </span>
              {s.label}
              {s.detail === null ? null : <span className="text-text-2"> · {s.detail}</span>}
            </li>
          ))}
        </ol>
      )}
      {outcome === null ? null : (
        <div className="px-3 pb-2" data-testid="sample-message">
          <Alert kind={outcome.kind === 'done' ? 'info' : 'error'}>{outcome.message}</Alert>
        </div>
      )}
    </section>
  );
}
