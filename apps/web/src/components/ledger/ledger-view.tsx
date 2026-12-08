'use client';

// The ledger screen (M13 S5, D-126): journal, reconciliation and balances. All of it is read only.
import { useRef, useState } from 'react';
import { JOURNAL_FILTERS, ListJournalResponse, ReconciliationResponse } from '@vantage/contracts';
import type { JournalFilter, LedgerBalancesResponse } from '@vantage/contracts';
import { clientGet } from '../../lib/client-api';
import { describeFailure } from '../../lib/errors';
import { formatUtc } from '../../lib/format';
import { FILTER_LABELS } from '../../lib/ledger';
import { formatMoney } from '../../lib/money';
import { PfPanel } from '../pf-panel';
import { secondaryButtonClass } from '../ui';
import { JournalTable } from './journal-table';
import { Reconciliation } from './reconciliation';

export function LedgerView(props: {
  initial: ListJournalResponse;
  balances: LedgerBalancesResponse | null;
}) {
  const [filter, setFilter] = useState<JournalFilter>('all');
  const [journal, setJournal] = useState<ListJournalResponse>(props.initial);
  const [loading, setLoading] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [result, setResult] = useState<ReconciliationResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const latest = useRef(0); // only the newest journal request may update the screen

  async function load(next: JournalFilter, cursor: string | null): Promise<void> {
    const id = (latest.current += 1);
    setLoading(true);
    setJournalError(null);
    const more = cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`;
    const r = await clientGet(`/v1/ledger/journal?filter=${next}${more}`, ListJournalResponse);
    if (id !== latest.current) return;
    setLoading(false);
    if (!r.ok) return setJournalError(describeFailure(r, 'load').message);
    setFilter(next);
    setJournal((old) =>
      cursor === null ? r.data : { ...r.data, entries: [...old.entries, ...r.data.entries] },
    );
  }

  async function run(): Promise<void> {
    setRunning(true);
    setRunError(null);
    const r = await clientGet('/v1/ledger/reconciliation', ReconciliationResponse);
    setRunning(false);
    if (r.ok) setResult(r.data);
    else {
      setResult(null); // an old pass must not stand in for a check that failed to run
      setRunError(describeFailure(r, 'load').message);
    }
  }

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
            className="overflow-x-auto"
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
      <div className="term-col">
        <PfPanel n={2} id="reconciliation" title="Reconciliation" testId="reconcile-panel">
          <Reconciliation
            result={result}
            running={running}
            error={runError}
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
          {props.balances === null ? (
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
                  {props.balances.balances.map((b) => (
                    <tr key={`${b.account}-${b.currency}`} data-testid="balance-row">
                      <th scope="row" className="text-text-1">
                        {b.account} · {b.currency}
                      </th>
                      <td className="r num text-text-0">{formatMoney(b.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-2 py-1 text-[length:var(--fs-label)] text-text-2">
                Positive is a debit balance, negative a credit balance. As of{' '}
                {formatUtc(props.balances.asOf)}; reload for newer figures.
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
