// The journal: one block per transaction with its debit and credit lines. Every amount and total is a server string.
import type { ListJournalResponse, JournalEntry } from '@vantage/contracts';
import { formatUtcShort, shortId } from '../../lib/format';
import { accountLabel } from '../../lib/ledger';
import { formatMoney } from '../../lib/money';

export function JournalTable(props: {
  entries: readonly JournalEntry[];
  all: ListJournalResponse['all'];
}) {
  return (
    <table className="grid-table sm:min-w-[560px]" data-testid="journal-table">
      <caption className="sr-only">Your ledger transactions, newest first</caption>
      <thead>
        <tr>
          <th scope="col" className="max-sm:hidden">
            Entry
          </th>
          <th scope="col" className="max-sm:hidden">
            Time (UTC)
          </th>
          <th scope="col">Account / memo</th>
          <th scope="col" className="r">
            Debit
          </th>
          <th scope="col" className="r">
            Credit
          </th>
        </tr>
      </thead>
      {props.entries.map((e) => (
        <tbody key={e.id} data-testid="journal-entry" data-kind={e.kind}>
          <tr className="bg-bg-2">
            <th scope="rowgroup" className="text-accent max-sm:hidden" title={e.id}>
              {shortId(e.id)}
            </th>
            <td className="whitespace-nowrap text-text-2 max-sm:hidden">
              {formatUtcShort(e.createdAt)}
            </td>
            <td colSpan={3} className="lg-memo text-text-0">
              {/* narrow screens have no entry and time columns */}
              <span className="block text-text-2 sm:hidden">
                <span className="text-accent">{shortId(e.id)}</span> · {formatUtcShort(e.createdAt)}
              </span>
              {e.title}
              {e.memo === null ? '' : ` · ${e.memo}`}
              {e.totals.every((t) => t.balanced) ? null : (
                <span className="ml-2 text-down" data-testid="entry-unbalanced">
                  NOT BALANCED
                </span>
              )}
            </td>
          </tr>
          {e.lines.map((l, i) => (
            <tr key={i} data-testid="journal-line">
              <td className="max-sm:hidden" />
              <td className="max-sm:hidden" />
              <td className="text-text-2 max-sm:whitespace-normal">
                {accountLabel(l.account)} · {l.currency}
              </td>
              <td className="r num text-text-0">{l.debit === null ? '' : formatMoney(l.debit)}</td>
              <td className="r num text-text-0">
                {l.credit === null ? '' : formatMoney(l.credit)}
              </td>
            </tr>
          ))}
        </tbody>
      ))}
      <tfoot>
        {props.all.totals.map((t) => (
          <tr key={t.currency} data-testid="journal-total">
            <td className="max-sm:hidden" />
            <td className="max-sm:hidden" />
            <th scope="row" className="text-text-2 max-sm:whitespace-normal">
              Total {t.currency}, all {String(props.all.entryCount)} matching entries
              {t.balanced ? '' : ' · NOT BALANCED'}
            </th>
            <td className="r num text-text-0">{formatMoney(t.debit)}</td>
            <td className="r num text-text-0">{formatMoney(t.credit)}</td>
          </tr>
        ))}
      </tfoot>
    </table>
  );
}
