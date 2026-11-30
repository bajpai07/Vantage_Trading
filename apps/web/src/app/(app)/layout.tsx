import Link from 'next/link';
import { AppNav } from '../../components/app-nav';
import { BfcacheGuard } from '../../components/bfcache-guard';
import { Brand } from '../../components/brand';
import { LogoutButton } from '../../components/logout-button';
import { SearchBox } from '../../components/search-box';
import { requireSession } from '../../lib/server-api';

/**
 * Everything under (app) is private. The session is checked here on the server for every request (D-66): without
 * one the visitor is redirected to the login page before any private page is rendered.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireSession();
  return (
    <>
      <BfcacheGuard />
      <header className="sticky top-[var(--banner-h)] z-20 border-b border-line bg-bg-1">
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 md:min-h-[var(--topbar-h)] md:py-0 lg:gap-x-5 lg:px-5">
          <Link href="/portfolio" aria-label="VANTAGE, go to portfolio">
            <Brand wordClass="max-[419px]:hidden md:max-[1023px]:hidden" />
          </Link>
          <AppNav />
          {/* a full-width second row on phones, inside the top bar from 768 px */}
          <div className="order-last w-full md:order-none md:ml-auto md:w-auto md:min-w-[180px] md:max-w-[340px] md:flex-1">
            <SearchBox />
          </div>
          <span className="sim-badge max-md:ml-auto" data-testid="sim-badge">
            SIM<span className="max-lg:hidden">&nbsp;· VIRTUAL MONEY</span>
          </span>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <span
              aria-hidden="true"
              className="hidden size-9 items-center justify-center rounded-full border border-line-strong bg-bg-3 text-[13px] font-semibold text-text-0 lg:inline-flex"
            >
              {me.displayName.trim().slice(0, 1).toUpperCase()}
            </span>
            <span
              data-testid="user-name"
              className="hidden max-w-32 truncate text-[12px] text-text-2 sm:max-md:inline xl:inline"
            >
              {me.displayName}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main id="main" className="glow-top w-full flex-1 px-3 pb-20 pt-3 md:px-5 md:pb-4 md:pt-4">
        <div className="mx-auto w-full max-w-[1440px]">{children}</div>
      </main>
      {me.email.endsWith('@demo.invalid') ? (
        <p data-testid="demo-notice" className="px-4 pb-2 text-[11px] text-text-3 md:px-5">
          You are using a temporary demo account. It cannot be recovered after you sign out.
        </p>
      ) : null}
    </>
  );
}
