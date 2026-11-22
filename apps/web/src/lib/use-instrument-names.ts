'use client';
// Names for the watchlist rows come from the server (M11 T4): ONE lookup (GET /v1/instruments?symbols=A,B) when the list is
// first known and ONE more when it changes (only for the symbols whose name is not known yet; none when nothing is missing).
// No polling. A failed lookup keeps what is known and shows tickers only, as before names existed; it is not retried in a loop.
import { useEffect, useRef, useState } from 'react';
import { InstrumentNamesResponse } from '@vantage/contracts';
import { clientGet } from './client-api';

export function useInstrumentNames(
  symbols: readonly string[],
  enabled: boolean,
): Readonly<Record<string, string>> {
  const [names, setNames] = useState<Readonly<Record<string, string>>>({});
  const known = useRef<ReadonlySet<string>>(new Set());
  const key = symbols.join(',');

  useEffect(() => {
    if (!enabled || key === '') return undefined;
    const missing = key.split(',').filter((s) => !known.current.has(s));
    if (missing.length === 0) return undefined;
    const ctl = new AbortController();
    void clientGet(
      `/v1/instruments?symbols=${encodeURIComponent(missing.join(','))}`,
      InstrumentNamesResponse,
      ctl.signal,
    ).then((r) => {
      if (ctl.signal.aborted || !r.ok) return;
      const got: Record<string, string> = {};
      for (const i of r.data.instruments) got[i.symbol] = i.name;
      known.current = new Set([...known.current, ...Object.keys(got)]);
      setNames((prev) => ({ ...prev, ...got }));
    });
    return () => ctl.abort();
  }, [key, enabled]);

  return names;
}
