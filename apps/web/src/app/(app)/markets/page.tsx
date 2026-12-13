import type { Metadata } from 'next';
import { InstrumentNamesResponse } from '@vantage/contracts';
import { MarketsView } from '../../../components/markets-view';
import { getWebConfig } from '../../../lib/config';
import { MARKET_SYMBOLS } from '../../../lib/market-symbols';
import { requireSession, serverGet } from '../../../lib/server-api';

export const metadata: Metadata = { title: 'Markets' };

export default async function MarketsPage() {
  const [, names] = await Promise.all([
    requireSession(),
    serverGet(
      `/v1/instruments?symbols=${encodeURIComponent(MARKET_SYMBOLS.join(','))}`,
      InstrumentNamesResponse,
    ),
  ]);
  return (
    <MarketsView
      pollMs={getWebConfig().portfolioPollMs}
      names={
        names.ok ? Object.fromEntries(names.data.instruments.map((i) => [i.symbol, i.name])) : {}
      }
    />
  );
}
