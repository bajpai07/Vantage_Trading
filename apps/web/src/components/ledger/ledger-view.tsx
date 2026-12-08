'use client';

// The ledger screen (M13 S5, D-126): journal, reconciliation and balances. All of it is read only.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  JOURNAL_FILTERS,
  LedgerBalancesResponse,
  ListJournalResponse,
  ReconciliationResponse,
} from '@vantage/contracts';
import type { JournalFilter } from '@vantage/contracts';
import { clientGet } from '../../lib/client-api';
import { describeFailure } from '../../lib/errors';
import { formatUtc } from '../../lib/format';
import { FILTER_LABELS, accountLabel } from '../../lib/ledger';
import { formatMoney } from '../../lib/money';
import { PfPanel } from '../pf-panel';
import { secondaryButtonClass } from '../ui';
import { JournalTable } from './journal-table';
import { Reconciliation } from './reconciliation';

export function LedgerView(props: {
  initial: ListJournalResponse;
  balances: LedgerBalancesResponse | null;
  /** How often to look for newer entries while the tab is visible. */
  pollMs: number;
}) {
  const [filter, setFilter] = useState<JournalFilter>('all');
  const [journal, setJournal] = useState<ListJournalResponse>(props.initial);
  const [loading, setLoading] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [result, setResult] = useState<ReconciliationResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [balances, setBalances] = useState<LedgerBalancesResponse | null>(props.balances);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const latest = useRef(0); // only the newest journal request may update the screen
  const wanted = useRef<JournalFilter>('all'); // the filter last asked for
  const seen = useRef(props.initial.ledgerEntryCount); // what the journal on screen was read from

  const load = useCallback(async (next: JournalFilter, cursor: string | null): Promise<void> => {
    wanted.current = next;
    const id = (latest.current += 1);
    setLoading(true);
    setJournalError(null);
    const more = cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`;
    const r = await clientGet(`/v1/ledger/journal?filter=${next}${more}`, ListJournalResponse);
    if (id !== latest.current) return;
    setLoading(false);
    if (!r.ok) return setJournalError(describeFailure(r, 'load').message);
    setFilter(next);
    if (cursor === null) seen.current = r.data.ledgerEntryCount;
    setJournal((old) =>
      cursor === null ? r.data : { ...r.data, entries: [...old.entries, ...r.data.entries] },
    );
  }, []);

  // balances carry the time they were read and the ledger's size; a changed size also reloads the journal, so the two
  // panels show the same data
  const refresh = useCallback(async (): Promise<void> => {
    const r = await clientGet('/v1/ledger/balances', LedgerBalancesResponse);
    setRefreshFailed(!r.ok);
    if (!r.ok) return;
    setBalances(r.data);
    if (r.data.ledgerEntryCount !== seen.current) await load(wanted.current, null);
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, props.pollMs);
    return () => clearInterval(timer);
  }, [props.pollMs, refresh]);

  async function run(): Promise<void> {
    setRunning(true);
    setRunError(null);
    const r = await clientGet('/v1/ledger/reconciliation', ReconciliationResponse);
    setRunning(false);
    if (r.ok) {
      setResult(r.data);
      await refresh();
    } else {
      setResult(null); // an old pass must not stand in for a check that failed to run
      setRunError(describeFailure(r, 'load').message);
    }
  }

  const stale =
    result !== null &&
    (journal.ledgerEntryCount > result.ledgerEntryCount ||
      (balances?.ledgerEntryCount ?? 0) > result.ledgerEntryCount);

  return (
    <div className="lg-grid" data-testid="ledger">
      <h1 className="sr-only">Ledger</h1>
      <PfPanel
        n={1}
        id="journal"
        title="Journal"
        meta="Append-only · double-entry"
        testId="journal-panel"
      >
        <div className="term-toolbar flex-wrap">
          <div role="group" aria-label="Journal filter" className="flex flex-wrap">
            {JOURNAL_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                className="term-tool"
                aria-pressed={filter === f}
                data-testid={`journal-filter-${f}`}
                onClick={() => void load(f, null)}
              >
                {FILTER_LABELS[f]}
              </button>
            ))}
          </div>
          <span
            className="ml-auto text-[length:var(--fs-label)] uppercase text-text-2"
            data-testid="journal-count"
          >
            {String(journal.all.entryCount)} {journal.all.entryCount === 1 ? 'entry' : 'entries'} ·{' '}
            {String(journal.all.lineCount)} {journal.all.lineCount === 1 ? 'line' : 'lines'}
          </span>
        </div>
        {journalError === null ? null : (
          <p role="alert" className="px-2 py-1 text-down" data-testid="journal-error">
            {journalError}{' '}
            <button
              type="button"
              className="text-accent underline"
              onClick={() => void load(filter, null)}
            >
              Try again
            </button>
          </p>
        )}
        {journal.entries.length === 0 ? (
          <p className="px-2 py-3 text-text-2" data-testid="journal-empty">
            No entries of this kind yet.
          </p>
        ) : (
          <div
            className="lg-journal overflow-x-auto"
            role="region"
            aria-label="Journal table"
            tabIndex={0}
            aria-busy={loading}
          >
            <JournalTable entries={journal.entries} all={journal.all} />
          </div>
        )}
        {journal.nextCursor === null ? null : (
          <div className="px-2 py-2">
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={loading}
              data-testid="journal-more"
              onClick={() => void load(filter, journal.nextCursor)}
            >
              {loading ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </PfPanel>
      <div className="term-col lg-side">
        <PfPanel n={2} id="reconciliation" title="Reconciliation" testId="reconcile-panel">
          <Reconciliation
            result={result}
            running={running}
            error={runError}
            stale={stale}
            onRun={() => void run()}
          />
        </PfPanel>
        <PfPanel
          n={3}
          id="balances"
          title="Balances"
          meta="From the ledger"
          testId="balances-panel"
        >
          {balances === null ? (
            <p className="px-2 py-2 text-text-2" data-testid="balances-error">
              The balances are not available right now.
            </p>
          ) : (
            <>
              <table className="grid-table" data-testid="balances-table">
                <caption className="sr-only">Your ledger account balances</caption>
                <thead>
                  <tr>
                    <th scope="col">Account</th>
                    <th scope="col" className="r">
                      Balance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {balances.balances.map((b) => (
                    <tr key={`${b.account}-${b.currency}`} data-testid="balance-row">
                      <th scope="row" className="text-text-1">
                        {accountLabel(b.account)} · {b.currency}
                      </th>
                      <td className="r num text-text-0">{formatMoney(b.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-2 py-1 text-[length:var(--fs-label)] text-text-2">
                Positive is a debit balance, negative a credit balance. As of{' '}
                {formatUtc(balances.asOf)}.{refreshFailed ? ' Could not refresh since then.' : ''}
              </p>
            </>
          )}
          <p className="m-2 border border-line px-2 py-1 text-[length:var(--fs-label)] text-text-2">
            Journal rows are never updated or deleted: the database refuses it. A correction is a
            new entry.
          </p>
        </PfPanel>
      </div>
    </div>
  );
}
