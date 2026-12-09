import type { Metadata } from 'next';
import { LoginForm } from '../../../components/auth-forms';
import { DemoButton, OrDivider } from '../../../components/demo-button';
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
      <div className="mt-4">
        <DemoButton enabled={demo} />
        {demo ? <OrDivider>or sign in</OrDivider> : null}
      </div>
      <h2 className="mt-3 text-[18px] font-semibold leading-6 text-text-0">Welcome back</h2>
      <p className="mb-4 mt-0.5 text-[13px] leading-5 text-text-2">
        Sign in to your practice account.
      </p>
      <LoginForm notice={notice} returnTo={returnTo} />
    </>
  );
}
