'use client';

// Panel 8, the latest fills of the whole account (GET /v1/executions): refreshed with the orders interval while the tab
// is visible, and at once after an order.
import { useEffect, useState } from 'react';
import { ListExecutionsResponse } from '@vantage/contracts';
import type { ExecutionItem } from '@vantage/contracts';
import { clientGet } from '../../lib/client-api';
import { formatUtcShort, formatUtcTime } from '../../lib/format';
import { formatMoney, formatPrice, formatQty } from '../../lib/money';

export function FillsTable({ pollMs, refreshSignal }: { pollMs: number; refreshSignal: number }) {
  const [rows, setRows] = useState<readonly ExecutionItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function cycle(): Promise<void> {
      if (!document.hidden) {
        const r = await clientGet(
          '/v1/executions?limit=20',
          ListExecutionsResponse,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (r.ok) setRows(r.data.executions);
        setFailed(!r.ok);
      }
      timer = setTimeout(() => void cycle(), pollMs);
    }
    void cycle();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [pollMs, refreshSignal]);

  if (rows === null)
    return failed ? (
      <p className="px-2 py-2 text-text-1" data-testid="fills-error">
        Your fills could not be loaded. Retrying.
      </p>
    ) : (
      <div aria-hidden="true" className="skeleton m-2 h-16" data-testid="fills-skeleton" />
    );
  if (rows.length === 0)
    return (
      <p className="px-2 py-2 text-text-2" data-testid="fills-empty">
        No fills yet.
      </p>
    );
  return (
    <div className="pn-body" role="region" aria-label="Recent fills table" tabIndex={0}>
      <table data-stack className="grid-table" data-testid="fills-table">
        <caption className="sr-only">Your latest fills</caption>
        <thead>
          <tr>
            <th scope="col">Time (UTC)</th>
            <th scope="col">Side</th>
            <th scope="col">Sym</th>
            <th scope="col" className="r">
              Qty
            </th>
            <th scope="col" className="r">
              Fill
            </th>
            <th scope="col" className="r">
              Fee
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} data-testid="fill-row">
              <td className="text-text-2" title={formatUtcShort(e.executedAt)}>
                {formatUtcTime(e.executedAt)}
              </td>
              <td className={e.side === 'BUY' ? 'text-up' : 'text-down'}>{e.side}</td>
              <th scope="row" className="text-accent">
                {e.symbol}
              </th>
              <td className="r">{formatQty(e.qty)}</td>
              <td className="r text-text-0">{formatPrice(e.price)}</td>
              <td className="r text-text-2">{formatMoney(e.fee)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
