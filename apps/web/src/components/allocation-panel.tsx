// Panel 2: where the equity is. Weights are the server's percentages; only bar widths are computed, from exact integers.
import { Fragment } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { shareWidths } from '../lib/chart';
import { DASH, formatMoney, isZeroDecimal } from '../lib/money';
import { PfPanel } from './pf-panel';
import { ALLOCATION_FILLS, allocationOrder } from '../lib/portfolio-view-data';

const BAR = 1000;

/** The legend square: the same fill class as the row's part of the bar. */
function Swatch({ fill }: { fill: string }) {
  return (
    <svg aria-hidden="true" data-swatch="" viewBox="0 0 8 8" className="mr-1.5 inline-block size-2">
      <rect width="8" height="8" className={fill} />
    </svg>
  );
}

interface Row {
  readonly name: string;
  readonly value: string | null;
  readonly pct: string | null | undefined;
  readonly fill: string;
  readonly other: boolean;
}

export function AllocationPanel({ p }: { p: PortfolioResponse }) {
  const { top, rest } = allocationOrder(p.positions);
  const position = (x: (typeof top)[number], fill: string, other: boolean): Row => ({
    name: x.symbol,
    value: x.marketValue,
    pct: x.weightPct,
    fill,
    other,
  });
  const rows: Row[] = [
    { name: 'USD cash', value: p.cash, pct: p.cashPct, fill: 'fill-alloc-cash', other: false },
    ...(isZeroDecimal(p.reservedUsd)
      ? []
      : [
          {
            name: 'Held for orders',
            value: p.reservedUsd,
            pct: p.reservedPct,
            fill: 'fill-alloc-held',
            other: false,
          },
        ]),
    ...top.map((x, i) => position(x, ALLOCATION_FILLS[i] ?? 'fill-alloc-other', false)),
    ...rest.map((x) => position(x, 'fill-alloc-other', true)),
  ];
  const widths = p.incomplete
    ? null
    : shareWidths(
        rows.map((r) => r.value ?? '0'),
        BAR,
      );
  // one segment per row, except that all of "Other" is one segment (pixel widths only)
  const segments: { key: string; x: number; w: number; fill: string }[] = [];
  let at = 0;
  rows.forEach((r, i) => {
    const w = widths?.[i] ?? 0;
    const last = segments[segments.length - 1];
    if (r.other && last?.key === 'other') last.w += w;
    else segments.push({ key: r.other ? 'other' : r.name, x: at, w, fill: r.fill });
    at += w;
  });
  const firstOther = rows.findIndex((r) => r.other);
  return (
    <PfPanel n={2} id="allocation" title="Allocation" meta="% of equity" testId="allocation">
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${String(BAR)} 14`}
        preserveAspectRatio="none"
        className="mx-3 my-2 h-3.5 flex-none bg-bg-3"
      >
        {segments.map((b) => (
          <rect
            key={b.key}
            data-segment={b.key}
            x={b.x}
            y="0"
            width={b.w}
            height="14"
            className={b.fill}
          />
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
              <Fragment key={r.name}>
                {i === firstOther ? (
                  <tr data-testid="allocation-other">
                    <th scope="colgroup" colSpan={4} className="text-text-2">
                      <Swatch fill="fill-alloc-other" />
                      Other ({String(rest.length)} position{rest.length === 1 ? '' : 's'})
                    </th>
                  </tr>
                ) : null}
                <tr data-testid="allocation-row" data-asset={r.name}>
                  <th scope="row" className="text-text-0">
                    <Swatch fill={r.fill} />
                    {r.name}
                  </th>
                  <td className="w-1/4">
                    <svg
                      aria-hidden="true"
                      viewBox={`0 0 ${String(BAR)} 6`}
                      preserveAspectRatio="none"
                      className="h-1.5 w-full"
                    >
                      <rect x="0" y="0" width={widths?.[i] ?? 0} height="6" className={r.fill} />
                    </svg>
                  </td>
                  <td className="r num text-text-0">{formatMoney(r.value)}</td>
                  <td className="r num">
                    {r.pct === null || r.pct === undefined ? DASH : `${r.pct}%`}
                  </td>
                </tr>
              </Fragment>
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
