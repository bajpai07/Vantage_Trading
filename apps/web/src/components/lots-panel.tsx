'use client';

// Panel 4: the open FIFO lots (GET /v1/portfolio/lots, D-132), read again whenever the portfolio refreshes. The totals
// row shows the portfolio's own totals, not a sum made here.
import { useEffect, useState } from 'react';
import { OpenLotsResponse } from '@vantage/contracts';
import type { PortfolioResponse } from '@vantage/contracts';
import { clientGet } from '../lib/client-api';
import { formatUtcShort } from '../lib/format';
import { DASH, formatMoney, formatPrice, formatQty, formatSigned } from '../lib/money';
import { PnlCell } from './money';
import { PfPanel } from './pf-panel';

const pct = (v: string | null | undefined): string =>
  v === null || v === undefined ? DASH : `${formatSigned(v)}%`;

export function LotsPanel({ p }: { p: PortfolioResponse }) {
  const [data, setData] = useState<OpenLotsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void clientGet('/v1/portfolio/lots', OpenLotsResponse, controller.signal).then((r) => {
      if (controller.signal.aborted) return;
      if (r.ok) setData(r.data);
      setFailed(!r.ok);
    });
    return () => controller.abort();
  }, [p.generatedAt]);
  return (
    <PfPanel
      n={4}
      id="lots"
      title="Open lots"
      meta="Cost remaining per lot · FIFO"
      testId="lots-panel"
    >
      {data === null ? (
        failed ? (
          <p className="px-2 py-2 text-text-1" data-testid="lots-error">
            Your lots could not be loaded. Trying again at the next refresh.
          </p>
        ) : (
          <div aria-hidden="true" className="skeleton m-2 h-16" />
        )
      ) : data.lots.length === 0 ? (
        <p className="px-2 py-2 text-text-2" data-testid="lots-empty">
          No open lots. A lot appears with each buy that fills.
        </p>
      ) : (
        <div className="pn-body max-h-72" role="region" aria-label="Open lots table" tabIndex={0}>
          <table data-stack className="grid-table" data-testid="lots-table">
            <caption className="sr-only">Your open lots, oldest first for each symbol</caption>
            <thead>
              <tr>
                <th scope="col">Lot</th>
                <th scope="col">Sym</th>
                <th scope="col">Opened (UTC)</th>
                <th scope="col" className="r">
                  Qty
                </th>
                <th scope="col" className="r">
                  Unit cost
                </th>
                <th scope="col" className="r">
                  Cost remaining
                </th>
                <th scope="col" className="r">
                  Mkt value
                </th>
                <th scope="col" className="r">
                  Unreal. P&amp;L
                </th>
                <th scope="col" className="r">
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              {data.lots.map((l) => (
                <tr key={l.id} data-testid="lot-row">
                  <td className="text-text-2" title={l.id}>
                    {l.id.slice(-6)}
                  </td>
                  <th scope="row" className="text-accent">
                    {l.symbol}
                  </th>
                  <td className="text-text-2">{formatUtcShort(l.openedAt)}</td>
                  <td className="r num">{formatQty(l.qtyOpen)}</td>
                  <td className="r num">{formatPrice(l.unitCost)}</td>
                  <td className="r num" data-testid="lot-cost">
                    {formatMoney(l.costRemaining)}
                  </td>
                  <td className="r num text-text-0">{formatMoney(l.marketValue)}</td>
                  <td className="r">
                    <PnlCell value={l.unrealisedPnl} />
                  </td>
                  <td className="r num">{pct(l.unrealisedPct)}</td>
                </tr>
              ))}
              <tr data-testid="lots-total">
                <th scope="row" colSpan={5} className="text-text-2">
                  Total (all positions)
                </th>
                <td className="r num">{formatMoney(p.exact.costBasis)}</td>
                <td className="r num text-text-0">{formatMoney(p.positionsValue)}</td>
                <td className="r">
                  <PnlCell value={p.unrealisedPnl} />
                </td>
                <td className="r num">{pct(p.unrealisedPct)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {data?.truncated === true ? (
        <p className="px-2 py-1 text-stale">
          Only the first {String(data.lots.length)} lots are listed.
        </p>
      ) : null}
      <p className="m-2 border border-line px-2 py-1 text-[length:var(--fs-label)] text-text-2">
        Cost comes from your simulated fills and is carried per lot; a sell uses the oldest lot
        first. Values use the simulated bid. Each row is rounded on its own, so rows may differ from
        the total by a cent.
      </p>
    </PfPanel>
  );
}
