'use client';

// "Try the demo" (M10, D-113; the primary action of the landing and sign-in pages, M13 S6, D-136): creates a FRESH temporary
// account through the normal registration endpoint and signs in. The address is a generated, unguessable one on the reserved
// non-routable domain demo.invalid, and the password is random: both are made in this browser, used once, and never shown,
// stored, logged or put in a URL. Every normal rule applies (validation, the per-address rate limits: a 429 is shown with the
// usual friendly message). The ledger is append-only, so these accounts are never deleted.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { clientRequest } from '../lib/client-api';
import { describeFailure } from '../lib/errors';
import type { FailureMessage } from '../lib/errors';
import { BoltIcon } from './icons';
import { Alert } from './ui';

const b64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
const random = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));

/** The line between the demo and the email form. */
export function OrDivider({ children }: { children: string }) {
  return (
    <div className="my-3 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-line-strong" />
      <span className="text-[length:var(--fs-label)] uppercase tracking-[0.08em] text-text-3">
        {children}
      </span>
      <span className="h-px flex-1 bg-line-strong" />
    </div>
  );
}

export function DemoButton({ enabled, className = '' }: { enabled: boolean; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<FailureMessage | null>(null);
  if (!enabled) return null;

  async function go(): Promise<void> {
    setBusy(true);
    setProblem(null);
    const hex = [...random(10)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const body = {
      email: `demo-${hex}@demo.invalid`,
      password: `${b64url(random(24))}aA1`,
      displayName: 'Demo visitor',
      countryCode: 'IN',
      confirmAdult: true,
      acceptTerms: true,
    };
    // the answer's schema is loaded on the click, not with the page (the home page ships no schema library)
    const { MeResponse } = await import('@vantage/contracts');
    const r = await clientRequest('POST', '/v1/auth/register', MeResponse, { body });
    if (r.ok) {
      router.replace('/portfolio');
      router.refresh();
      return;
    }
    setBusy(false);
    setProblem(describeFailure(r, 'register'));
  }

  return (
    <section aria-labelledby="demo-title" data-testid="demo-section" className={className}>
      <h2 id="demo-title" className="sr-only">
        Try the demo
      </h2>
      {problem === null ? null : (
        <div className="mb-2" data-testid="demo-problem">
          <Alert kind="error" support={problem.support}>
            {problem.message}
          </Alert>
        </div>
      )}
      <button
        type="button"
        data-testid="demo-button"
        disabled={busy}
        aria-busy={busy}
        onClick={() => void go()}
        className="btn btn-primary btn-lg shine w-full"
      >
        {busy ? null : <BoltIcon size={18} />}
        {busy ? 'Creating a demo account…' : 'Try the demo · no sign-up'}
      </button>
      <p className="mt-2 text-[12px] leading-5 text-text-3">
        A fresh $10,000 virtual account in one click, not recoverable after sign-out. By continuing
        you confirm you are an adult and accept the terms: virtual money, simulated prices.
      </p>
    </section>
  );
}
