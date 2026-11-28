'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** "Sign in" and "Create account": two links between the two routes, drawn as a segmented control (M12 mock). */
export function AuthTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="seg !rounded-lg">
      {(
        [
          ['/login', 'Sign in'],
          ['/register', 'Create account'],
        ] as const
      ).map(([href, label]) => (
        <Link
          key={href}
          href={href}
          data-testid={`auth-tab-${href.slice(1)}`}
          aria-current={pathname === href ? 'page' : undefined}
          data-on={pathname === href}
          className="seg-item !min-h-10 !text-[14px] max-md:!min-h-11"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
