import { BfcacheGuard } from '../../components/bfcache-guard';
import { Shell } from '../../components/terminal-chrome';
import { getFeedInfo } from '../../lib/feed';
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
      <Shell
        displayName={me.displayName}
        feed={await getFeedInfo()}
        demoAccount={me.email.endsWith('@demo.invalid')}
      >
        <div className="mx-auto w-full max-w-[1440px] px-2 pt-2 md:pb-2 has-[.pf-wide]:max-w-[2200px]">
          {children}
        </div>
      </Shell>
    </>
  );
}
