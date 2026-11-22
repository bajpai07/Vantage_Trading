import Link from 'next/link';
import { Brand } from './brand';

/** The slim header of the public pages (About, Third-party notices): the mark, a way back to the app, and nothing private. */
export function PublicHeader() {
  return (
    <header className="border-b border-line bg-bg-1">
      <div className="mx-auto flex min-h-12 max-w-3xl items-center justify-between px-4 py-2">
        <Link
          href="/login"
          aria-label="VANTAGE, go to sign in"
          className="text-text-0 hover:text-text-0"
        >
          <Brand />
        </Link>
        <Link href="/login" data-testid="public-header-signin" className="text-[13px]">
          Sign in
        </Link>
      </div>
    </header>
  );
}
