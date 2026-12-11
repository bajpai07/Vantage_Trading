import type { Metadata } from 'next';
import { COUNTRY_CODES } from '@vantage/contracts';
import { RegisterForm } from '../../../components/auth-forms';
import { AuthTabs } from '../../../components/auth-tabs';
import { DemoButton } from '../../../components/demo-button';
import { getWebConfig } from '../../../lib/config';

export const metadata: Metadata = { title: 'Create account' };

/** Country names are computed on the server (one source for the options, so server and browser always agree). */
function countryOptions(): Array<{ code: string; name: string }> {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  return COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) =>
    a.name.localeCompare(b.name, 'en'),
  );
}

export default function RegisterPage() {
  const demo = getWebConfig().demoAccounts;
  return (
    <>
      <div className="card p-6 md:p-7">
        <h1 className="mb-4 text-[18px] font-semibold leading-6 text-text-0">
          Create your account
        </h1>
        <RegisterForm countries={countryOptions()} />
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
