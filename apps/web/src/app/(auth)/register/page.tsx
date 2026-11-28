import type { Metadata } from 'next';
import { COUNTRY_CODES } from '@vantage/contracts';
import { RegisterForm } from '../../../components/auth-forms';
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
  return (
    <>
      <h1 className="mt-7 text-[26px] font-semibold leading-8 tracking-[-0.025em] text-text-0">
        Create your account
      </h1>
      <p className="mb-6 mt-1.5 text-[14px] leading-5 text-text-2">
        You start with $10,000 of virtual money. Nothing here is real trading.
      </p>
      <RegisterForm countries={countryOptions()} />
      <DemoButton enabled={getWebConfig().demoAccounts} />
    </>
  );
}
