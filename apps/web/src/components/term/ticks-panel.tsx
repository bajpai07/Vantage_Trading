'use client';

// Panel 9, "Quote ticks": the quotes THIS page has received for the symbol, newest first. They are not trade prints (the
// platform has none), which is why the panel is not called time and sales and shows no size.
import { useEffect, useState } from 'react';
import type { QuoteItem } from '@vantage/contracts';
import { compareDecimals } from '../../lib/range';
import { formatUtcTime } from '../../lib/format';
import { formatPrice } from '../../lib/money';

const MAX = 30;

interface Tick {
  readonly asOf: string;
  readonly last: string;
  readonly up: boolean | null;
}

export function QuoteTicks({ quote }: { quote: QuoteItem }) {
  const [ticks, setTicks] = useState<readonly Tick[]>([]);
  const { asOf, last } = quote;
  useEffect(() => {
    if (asOf === null || last === undefined) return;
    setTicks((t) => {
      const prev = t[0];
      if (prev !== undefined && prev.asOf === asOf && prev.last === last) return t;
      const c = prev === undefined ? 0 : compareDecimals(last, prev.last);
      return [{ asOf, last, up: c === 0 ? null : c > 0 }, ...t].slice(0, MAX);
    });
  }, [asOf, last]);

  if (ticks.length === 0)
    return (
      <p className="px-2 py-2 text-text-2" data-testid="ticks-empty">
        No quote received yet.
      </p>
    );
  return (
    <div className="pn-body" role="region" aria-label="Quote ticks table" tabIndex={0}>
      <table className="grid-table" data-testid="ticks-table">
        <caption className="sr-only">Quotes received on this page, newest first</caption>
        <thead>
          <tr>
            <th scope="col">Time (UTC)</th>
            <th scope="col" className="r">
              Last
            </th>
          </tr>
        </thead>
        <tbody>
          {ticks.map((t) => (
            <tr key={`${t.asOf}|${t.last}`} data-testid="tick-row">
              <td className="text-text-2">{formatUtcTime(t.asOf)}</td>
              <td className={`r ${t.up === null ? 'text-text-0' : t.up ? 'text-up' : 'text-down'}`}>
                {formatPrice(t.last)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
