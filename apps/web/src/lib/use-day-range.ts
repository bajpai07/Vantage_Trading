'use client';
// The 24 hour high and low of the instrument, computed by the server from its simulated candles (D-131). Read once a
// minute while the tab is visible. Null (a dash on screen) when the server has none.
import { useEffect, useState } from 'react';
import { DayRangeResponse } from '@vantage/contracts';
import { clientGet } from './client-api';

const REFRESH_MS = 60_000;

export function useDayRange(symbol: string): { high: string; low: string } | null {
  const [range, setRange] = useState<{ high: string; low: string } | null>(null);
  useEffect(() => {
    setRange(null);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function cycle(): Promise<void> {
      if (!document.hidden) {
        const r = await clientGet(
          `/v1/market/day-range?symbol=${encodeURIComponent(symbol)}`,
          DayRangeResponse,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (r.ok)
          setRange(
            r.data.high === null || r.data.low === null
              ? null
              : { high: r.data.high, low: r.data.low },
          );
      }
      timer = setTimeout(() => void cycle(), REFRESH_MS);
    }
    void cycle();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [symbol]);
  return range;
}
