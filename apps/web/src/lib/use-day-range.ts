'use client';
// The 24 hour high and low of a market that trades around the clock: the 25 latest hourly candles, kept to those that
// opened within the last 24 hours, compared exactly. Other markets get no figure (24 hourly candles would span days).
import { useEffect, useState } from 'react';
import { CandlesResponse } from '@vantage/contracts';
import { clientGet } from './client-api';
import { highLow } from './range';

const REFRESH_MS = 60_000;
const DAY_MS = 86_400_000;

export function useDayRange(
  symbol: string,
  enabled: boolean,
): { high: string; low: string } | null {
  const [range, setRange] = useState<{ high: string; low: string } | null>(null);
  useEffect(() => {
    setRange(null);
    if (!enabled) return undefined;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function cycle(): Promise<void> {
      if (!document.hidden) {
        const r = await clientGet(
          `/v1/market/candles?symbol=${encodeURIComponent(symbol)}&interval=1h&limit=25`,
          CandlesResponse,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (r.ok) {
          // measured back from the newest candle, so a test or demo clock does not matter
          const newest = r.data.candles[r.data.candles.length - 1];
          const from = newest === undefined ? 0 : Date.parse(newest.t) - DAY_MS;
          setRange(highLow(r.data.candles.filter((c) => Date.parse(c.t) > from)));
        }
      }
      timer = setTimeout(() => void cycle(), REFRESH_MS);
    }
    void cycle();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [symbol, enabled]);
  return range;
}
