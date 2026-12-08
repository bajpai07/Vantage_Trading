// Panel 2. The badge comes only from a run made now: NOT RUN until the user runs it, then the server's answer and time.
import { RECONCILE_CHECKS } from '@vantage/contracts';
import type { ReconciliationResponse } from '@vantage/contracts';
import { formatUtc } from '../../lib/format';
import { CHECK_NAMES, checkLabel } from '../../lib/ledger';
import { secondaryButtonClass } from '../ui';

export function Reconciliation(props: {
  result: ReconciliationResponse | null;
  running: boolean;
  error: string | null;
  onRun: () => void;
}) {
  const { result } = props;
  const badge = result === null ? 'NOT RUN' : result.balanced ? 'BALANCED' : 'NOT BALANCED';
  const tone =
    result === null
      ? 'border-line-strong text-text-1'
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
            : `Run at ${formatUtc(result.checkedAt)}`}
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
                <td className="!whitespace-normal text-text-1">{CHECK_NAMES[id]}</td>
                <td
                  className={`r ${c === undefined ? 'text-text-2' : c.passed ? 'text-up' : 'text-down'}`}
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
    </>
  );
}
