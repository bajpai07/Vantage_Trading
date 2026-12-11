import type { Metadata } from 'next';
import { LoginForm } from '../../../components/auth-forms';
import { AuthTabs } from '../../../components/auth-tabs';
import { DemoButton } from '../../../components/demo-button';
import { getWebConfig } from '../../../lib/config';
import { safeReturnTo } from '../../../lib/return-to';

export const metadata: Metadata = { title: 'Sign in' };

/** Only this fixed set of reasons is ever shown: nothing from the query string is echoed. */
const NOTICES: Readonly<Record<string, string>> = {
  expired: 'Your session has expired. Please sign in again.',
  'signed-out': 'You have been signed out.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const reason = sp.reason;
  const returnTo = safeReturnTo(sp.next);
  const demo = getWebConfig().demoAccounts;
  const notice = typeof reason === 'string' ? (NOTICES[reason] ?? null) : null;
  return (
    <>
      <h1 className="sr-only">Sign in</h1>
      <div className="card p-6 md:p-7">
        <LoginForm notice={notice} returnTo={returnTo} />
      </div>
      <div className="flex items-start justify-between gap-4">
        <DemoButton enabled={demo} variant="link" className="max-w-[260px]" />
        <AuthTabs />
      </div>
      {demo ? (
        <p className="text-[12px] leading-5 text-text-3">
          The demo is a fresh $10,000 virtual account, not recoverable after sign-out. By trying it
          you confirm you are an adult and accept the terms: virtual money, simulated prices.
        </p>
      ) : null}
    </>
  );
}
