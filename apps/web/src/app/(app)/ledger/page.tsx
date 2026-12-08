import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LedgerBalancesResponse, ListJournalResponse } from '@vantage/contracts';
import { LedgerView } from '../../../components/ledger/ledger-view';
import { LoadError } from '../../../components/load-error';
import { getWebConfig } from '../../../lib/config';
import { serverGet } from '../../../lib/server-api';

export const metadata: Metadata = { title: 'Ledger' };

export default async function LedgerPage() {
  const [journal, balances] = await Promise.all([
    serverGet('/v1/ledger/journal', ListJournalResponse),
    serverGet('/v1/ledger/balances', LedgerBalancesResponse),
  ]);
  if (!journal.ok) {
    if (journal.kind === 'unauthenticated') redirect('/login?reason=expired');
    return <LoadError failure={journal} what="Ledger" />;
  }
  return (
    <LedgerView
      initial={journal.data}
      balances={balances.ok ? balances.data : null}
      pollMs={getWebConfig().portfolioPollMs}
    />
  );
}
