import type { EquitySnapshot } from '@vantage/contracts';
import { formatMoney } from '../lib/money';

/** The chart's text summary, from server strings. */
export function equitySummary(snapshots: readonly EquitySnapshot[]): string {
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  return `Equity from ${first?.date ?? ''}: ${formatMoney(first?.equity)} to ${last?.date ?? ''}: ${formatMoney(last?.equity)}`;
}

/**
 * What the canvas cannot say: the first and last figures, which days are incomplete (a position had no price, so the curve
 * never pretends a partial day is complete), and the same numbers as a table.
 */
export function EquityDetails({ snapshots }: { snapshots: readonly EquitySnapshot[] }) {
  const first = snapshots[0];
  const last = snapshots[snapshots.length - 1];
  const incomplete = snapshots.filter((s) => !s.valuedComplete);
  return (
    <div className="px-2 pb-1 text-[length:var(--fs-label)] text-text-2">
      <p className="flex flex-wrap justify-between gap-x-4">
        <span>
          {first?.date} <span className="num text-text-1">{formatMoney(first?.equity)}</span>
        </span>
        <span>
          {last?.date} <span className="num text-text-1">{formatMoney(last?.equity)}</span>
        </span>
      </p>
      {incomplete.length === 0 ? null : (
        <p className="text-warn" data-testid="equity-incomplete">
          Marked days: at least one position had no price, so its value is left out.
        </p>
      )}
      <p>
        Axis labels are rounded; exact values in the data table.{' '}
        <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">
          Charts by TradingView
        </a>
      </p>
      <details>
        <summary className="cursor-pointer py-1 font-semibold text-accent-hi">
          Open data table
        </summary>
        <div
          className="relative max-h-48 overflow-auto"
          tabIndex={0}
          role="region"
          aria-label="Equity history table"
        >
          <table className="grid-table" data-testid="equity-table">
            <caption className="sr-only">Daily equity snapshots</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col" className="r">
                  Cash
                </th>
                <th scope="col" className="r">
                  Positions
                </th>
                <th scope="col" className="r">
                  Equity
                </th>
                <th scope="col">Complete</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.date} data-complete={s.valuedComplete ? 'true' : 'false'}>
                  <th scope="row" className="num text-text-1">
                    {s.date}
                  </th>
                  <td className="r num">{formatMoney(s.cash)}</td>
                  <td className="r num">{formatMoney(s.positionsValue)}</td>
                  <td className="r num text-text-0">{formatMoney(s.equity)}</td>
                  <td>{s.valuedComplete ? 'Yes' : 'No: a position had no price'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
