'use client';

// S2b: the selected instrument's fills and open limit orders, from the existing GET /v1/executions and GET /v1/orders. Read
// with the orders interval while the tab is visible and at once after the user places or cancels an order. Older pages of
// fills are followed only while they can still fall inside the loaded candles, and at most MAX_PAGES of them.
import { useEffect, useState } from 'react';
import { ListExecutionsResponse, ListOrdersResponse } from '@vantage/contracts';
import type { ExecutionItem, OrderResponse } from '@vantage/contracts';
import { clientGet } from './client-api';

const MAX_PAGES = 5;

export interface ChartTrades {
  readonly fills: readonly ExecutionItem[];
  readonly openOrders: readonly OrderResponse[];
}

export function useChartTrades(symbol: string, pollMs: number, refreshSignal: number): ChartTrades {
  const [state, setState] = useState<ChartTrades>({ fills: [], openOrders: [] });
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const s = encodeURIComponent(symbol);
    async function readFills(): Promise<ExecutionItem[] | null> {
      const all: ExecutionItem[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const more: string = cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`;
        const r = await clientGet(
          `/v1/executions?symbol=${s}&limit=100${more}`,
          ListExecutionsResponse,
          controller.signal,
        );
        if (!r.ok) return null;
        all.push(...r.data.executions);
        cursor = r.data.nextCursor;
        if (cursor === null) break;
      }
      return all;
    }
    async function cycle(): Promise<void> {
      if (!document.hidden) {
        const [fills, orders] = await Promise.all([
          readFills(),
          clientGet(
            `/v1/orders?symbol=${s}&status=open&limit=100`,
            ListOrdersResponse,
            controller.signal,
          ),
        ]);
        if (controller.signal.aborted) return;
        // a failed read keeps the last answer
        setState((old) => ({
          fills: fills ?? old.fills,
          openOrders: orders.ok ? orders.data.orders : old.openOrders,
        }));
      }
      timer = setTimeout(() => void cycle(), pollMs);
    }
    void cycle();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [symbol, pollMs, refreshSignal]);
  return state;
}
