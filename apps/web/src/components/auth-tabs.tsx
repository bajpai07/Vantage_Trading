'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** The way to the other of the two routes: "Create account" on sign-in, "Sign in" on registration (M15 mock). */
export function AuthTabs() {
  const other = usePathname() === '/register' ? '/login' : '/register';
  return (
    <nav aria-label="Account" className="ml-auto">
      <Link
        href={other}
        data-testid={`auth-tab-${other.slice(1)}`}
        className="inline-flex min-h-11 items-center text-[15px] text-text-3 hover:text-text-0"
      >
        {other === '/login' ? 'Sign in' : 'Create account'}
      </Link>
    </nav>
  );
}
