'use client';

// "Add sample activity" (M11 T5, D-118): a clearly labelled SECONDARY action for a temporary demo account, shown only when the
// server turned the demo on (DEMO_ACCOUNTS=on) and the account is a demo account. Progress is shown per order, a rejection is shown
// honestly, and a second click is impossible (the button is replaced) and harmless (the checks refuse and the keys replay).
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { runSampleActivity, sampleFlagKey } from '../lib/sample-activity';
import type { SampleOutcome, SampleStepView } from '../lib/sample-activity';
import { Alert, secondaryButtonClass } from './ui';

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

export function SampleActivity({ accountId }: { accountId: string }) {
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

  if (!ready) return null;
  return (
    <section
      aria-labelledby="sample-title"
      data-testid="sample-activity"
      // once created it is only a label: a slim line, not a card
      className={created ? 'mb-3' : 'card mb-4 p-5'}
    >
      {created ? (
        <p data-testid="sample-label" className="pill pill-neutral">
          Sample activity created by the demo button
        </p>
      ) : (
        <>
          <h2 id="sample-title" className="mb-1 text-[14px] font-semibold text-text-0">
            Want something to look at?
          </h2>
          <p className="mb-3 text-[13px] text-text-1">
            Add a few small orders to this demo account: a fractional BTC-USD buy, a partial sell, a
            resting limit buy below the market and a resting limit sell above your cost (and a stock
            buy when the stock market is open). They are placed with your own session through the
            normal order API, so they are real orders in this account with real timestamps.
          </p>
          <button
            type="button"
            data-testid="sample-activity-button"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void go()}
            className={secondaryButtonClass}
          >
            {busy ? 'Adding sample activity…' : 'Add sample activity'}
          </button>
        </>
      )}
      {steps.length === 0 ? null : (
        <ol
          data-testid="sample-progress"
          aria-label="Sample activity progress"
          className="mt-3 space-y-1 text-[13px]"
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
        <div className="mt-3" data-testid="sample-message">
          <Alert kind={outcome.kind === 'done' ? 'info' : 'error'}>{outcome.message}</Alert>
        </div>
      )}
    </section>
  );
}
