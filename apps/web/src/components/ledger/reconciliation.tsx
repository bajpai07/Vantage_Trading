// Panel 2. The badge comes only from a run made on this screen: NOT RUN until the user runs it, then the server's answer and
// time. Once the ledger has newer entries than the run saw, the badge is STALE, whatever the run said.
import { RECONCILE_CHECKS } from '@vantage/contracts';
import type { ReconciliationResponse } from '@vantage/contracts';
import { formatUtc } from '../../lib/format';
import { CHECK_NAMES, checkLabel } from '../../lib/ledger';
import { secondaryButtonClass } from '../ui';

export function Reconciliation(props: {
  result: ReconciliationResponse | null;
  running: boolean;
  error: string | null;
  /** The ledger has more transactions than the run saw. */
  stale?: boolean;
  onRun: () => void;
}) {
  const { result } = props;
  const stale = result !== null && props.stale === true;
  const badge =
    result === null ? 'NOT RUN' : stale ? 'STALE' : result.balanced ? 'BALANCED' : 'NOT BALANCED';
  const tone =
    result === null
      ? 'border-line-strong text-text-1'
      : stale
        ? 'border-stale text-stale'
        : result.balanced
          ? 'border-gain bg-gain text-ink'
          : 'border-down bg-loss text-ink';
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 px-2 py-2">
        <span className={`border px-2 py-1 font-semibold ${tone}`} data-testid="reconcile-badge">
          {badge}
        </span>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={props.onRun}
          disabled={props.running}
          data-testid="reconcile-run"
        >
          {props.running ? 'Checking…' : result === null ? 'Run check' : 'Run again'}
        </button>
        <span className="text-[length:var(--fs-label)] text-text-2" data-testid="reconcile-time">
          {result === null
            ? 'Checks your account now. Nothing is changed or saved.'
            : `Run at ${formatUtc(result.checkedAt)}${stale ? ' · newer entries since' : ''}`}
        </span>
      </div>
      <p role="status" className="px-2 text-down" data-testid="reconcile-error">
        {props.error}
      </p>
      <table className="grid-table" data-testid="reconcile-table">
        <caption className="sr-only">The checks and their result</caption>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Check</th>
            <th scope="col" className="r">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {RECONCILE_CHECKS.map((id) => {
            const c = result?.checks.find((x) => x.id === id);
            return (
              <tr key={id} data-testid="reconcile-row" data-check={id}>
                <th scope="row" className="text-accent">
                  {checkLabel(id)}
                </th>
                <td className="text-text-1" title={CHECK_NAMES[id].full}>
                  <span aria-hidden="true">{CHECK_NAMES[id].short}</span>
                  <span className="sr-only">{CHECK_NAMES[id].full}</span>
                </td>
                <td
                  className={`r ${c === undefined || stale ? 'text-text-2' : c.passed ? 'text-up' : 'text-down'}`}
                >
                  {c === undefined
                    ? 'NOT RUN'
                    : c.passed
                      ? 'PASS'
                      : `FAIL (${String(c.violations)})`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p
        className="px-2 py-1 text-[length:var(--fs-label)] text-text-2"
        data-testid="reconcile-footnote"
      >
        I8, I9 specified, not yet implemented.
      </p>
    </>
  );
}
