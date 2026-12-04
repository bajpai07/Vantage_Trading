// Panel 5: what makes up the total P&L: unrealised per open position, realised, and fees paid. Every figure is the
// server's; only the bar lengths are computed (lib/chart.ts).
import type { PortfolioResponse } from '@vantage/contracts';
import { divergingWidths } from '../lib/chart';
import { direction, isZeroDecimal } from '../lib/money';
import { PnlCell } from './money';
import { PfPanel } from './pf-panel';

const HALF = 500;

export function ContributionPanel({ p }: { p: PortfolioResponse }) {
  const items: ReadonlyArray<{ name: string; value: string }> = [
    ...p.positions.flatMap((x) =>
      x.unrealisedPnl === null ? [] : [{ name: x.symbol, value: x.unrealisedPnl }],
    ),
    { name: 'Realised', value: p.realisedPnl },
    // a fee takes money out: shown with a minus sign (text only, no arithmetic)
    { name: 'Fees', value: isZeroDecimal(p.fees) ? p.fees : `-${p.fees}` },
  ];
  const widths = divergingWidths(
    items.map((i) => i.value),
    HALF,
  );
  return (
    <PfPanel
      n={5}
      id="contribution"
      title="P&L contribution"
      meta="USD"
      testId="contribution-panel"
    >
      <ul>
        {items.map((item, i) => {
          const w = widths?.[i] ?? 0;
          const down = direction(item.value) === 'down';
          return (
            <li
              key={item.name}
              data-testid="contribution-row"
              className="grid grid-cols-[84px_minmax(0,1fr)_96px] items-center gap-2 border-b border-line-soft px-2 py-1"
            >
              <span className="text-text-0">{item.name}</span>
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${String(2 * HALF)} 12`}
                preserveAspectRatio="none"
                className="h-3 w-full"
              >
                <rect
                  x={down ? HALF - w : HALF}
                  y="0"
                  width={w}
                  height="12"
                  className={down ? 'fill-loss' : 'fill-gain'}
                />
              </svg>
              <span className="text-right">
                <PnlCell value={item.value} />
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex justify-between px-2 py-2" data-testid="contribution-net">
        <span className="text-accent">NET</span>
        <PnlCell value={p.totalReturn} />
      </p>
      {p.incomplete ? (
        <p className="px-2 pb-2 text-[length:var(--fs-label)] text-stale">
          A position has no price, so there is no net figure.
        </p>
      ) : null}
    </PfPanel>
  );
}
