import type { Metadata } from 'next';
import { LoginForm } from '../../../components/auth-forms';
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
  const notice = typeof reason === 'string' ? (NOTICES[reason] ?? null) : null;
  return (
    <>
      <h1 className="sr-only">Sign in</h1>
      <h2 className="mt-7 text-[26px] font-semibold leading-8 tracking-[-0.025em] text-text-0">
        Welcome back
      </h2>
      <p className="mb-6 mt-1.5 text-[14px] leading-5 text-text-2">
        Sign in to your practice account.
      </p>
      <LoginForm notice={notice} returnTo={returnTo} />
      <DemoButton enabled={getWebConfig().demoAccounts} />
    </>
  );
}
