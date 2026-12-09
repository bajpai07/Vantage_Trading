import type { Metadata } from 'next';
import { COUNTRY_CODES } from '@vantage/contracts';
import { RegisterForm } from '../../../components/auth-forms';
import { DemoButton, OrDivider } from '../../../components/demo-button';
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
      <div className="mt-4">
        <DemoButton enabled={demo} />
        {demo ? <OrDivider>or create an account</OrDivider> : null}
      </div>
      <h1 className="mt-3 text-[18px] font-semibold leading-6 text-text-0">Create your account</h1>
      <p className="mb-4 mt-0.5 text-[13px] leading-5 text-text-2">
        You start with $10,000 of virtual money. Nothing here is real trading.
      </p>
      <RegisterForm countries={countryOptions()} />
    </>
  );
}
