// Panel 2: where the equity is. Weights are the server's percentages; only bar widths are computed, from exact integers.
import type { PortfolioResponse } from '@vantage/contracts';
import { shareWidths } from '../lib/chart';
import { DASH, formatMoney, isZeroDecimal } from '../lib/money';
import { PfPanel } from './pf-panel';

const BAR = 1000;
const FILLS = ['fill-line-strong', 'fill-accent', 'fill-gain', 'fill-info', 'fill-warn'];

export function AllocationPanel({ p }: { p: PortfolioResponse }) {
  const rows = [
    { name: 'USD cash', value: p.cash, pct: p.cashPct },
    ...(isZeroDecimal(p.reservedUsd)
      ? []
      : [{ name: 'Held for orders', value: p.reservedUsd, pct: p.reservedPct }]),
    ...p.positions.map((x) => ({ name: x.symbol, value: x.marketValue, pct: x.weightPct })),
  ];
  const widths = p.incomplete
    ? null
    : shareWidths(
        rows.map((r) => r.value ?? '0'),
        BAR,
      );
  let at = 0;
  const bars = rows.map((_, i) => {
    const w = widths?.[i] ?? 0;
    const x = at;
    at += w;
    return { x, w, fill: FILLS[i % FILLS.length] };
  });
  return (
    <PfPanel n={2} id="allocation" title="Allocation" meta="% of equity" testId="allocation">
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(BAR)} 14`}
        preserveAspectRatio="none"
        className="mx-3 my-2 h-3.5 flex-none bg-bg-3"
      >
        {bars.map((b, i) => (
          <rect key={rows[i]?.name} x={b.x} y="0" width={b.w} height="14" className={b.fill} />
        ))}
      </svg>
      <div className="pn-body" role="region" aria-label="Allocation table" tabIndex={0}>
        <table className="grid-table" data-testid="allocation-table">
          <caption className="sr-only">Where your simulated money is</caption>
          <thead>
            <tr>
              <th scope="col">Asset</th>
              <th scope="col">
                <span className="sr-only">Share</span>
              </th>
              <th scope="col" className="r">
                Value
              </th>
              <th scope="col" className="r">
                Wt
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name} data-testid="allocation-row">
                <th scope="row" className="text-text-0">
                  {r.name}
                </th>
                <td className="w-1/4">
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${String(BAR)} 6`}
                    preserveAspectRatio="none"
                    className="h-1.5 w-full"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={bars[i]?.w ?? 0}
                      height="6"
                      className={bars[i]?.fill}
                    />
                  </svg>
                </td>
                <td className="r num text-text-0">{formatMoney(r.value)}</td>
                <td className="r num">
                  {r.pct === null || r.pct === undefined ? DASH : `${r.pct}%`}
                </td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="text-text-2">
                Total
              </th>
              <td />
              <td className="r num text-text-0">{formatMoney(p.equity)}</td>
              <td className="r num">{p.incomplete ? DASH : '100%'}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </PfPanel>
  );
}
