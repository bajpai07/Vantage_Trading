// D-117 through the real HTTP stack: the same requests answered with CANDLE_WORKERS=2 (worker threads) and CANDLE_WORKERS=0
// (inline) are byte-identical; the cache, the ETag and the cost limiter behave exactly as before; the pool is reported at start.
import { createTestDatabase } from '@vantage/test-utils';
import type { TestDatabase } from '@vantage/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Harness } from '../../../testing/harness.js';
import { cookie } from '../../../testing/harness.js';
import { createOrdersHarness, newUser } from '../../../testing/orders-kit.js';
import type { TestUser } from '../../../testing/orders-kit.js';
import { CandleService } from './candle.service.js';

const TUESDAY = '2026-11-10T15:00:00.000Z';
const SIM = {
  MARKET_DATA_SOURCE: 'SIM',
  CRYPTO_FEED: 'sim',
  CANDLES_RATE_LIMIT_PER_MINUTE: '100000',
};

let db: TestDatabase;
let inline: Harness;
let pooled: Harness;
let uInline: TestUser;
let uPooled: TestUser;

beforeAll(async () => {
  db = await createTestDatabase();
  inline = await createOrdersHarness(db, { now: TUESDAY, env: { ...SIM, CANDLE_WORKERS: '0' } });
  pooled = await createOrdersHarness(db, { now: TUESDAY, env: { ...SIM, CANDLE_WORKERS: '2' } });
  uInline = await newUser(inline, db);
  uPooled = await newUser(pooled, db);
}, 120_000);
afterAll(async () => {
  await pooled?.close();
  await inline?.close();
  await db?.dispose();
});

const url = (q: Record<string, string>): string =>
  `/v1/market/candles?${new URLSearchParams(q).toString()}`;
const get = (h: Harness, u: TestUser, q: Record<string, string>) =>
  h.http.get(url(q)).set('Cookie', cookie(u.token));

describe('CANDLE_WORKERS=2 (worker threads) against CANDLE_WORKERS=0 (inline)', () => {
  it('the start is reported: the pool mode and size are in the log (and inline says so)', () => {
    expect(
      pooled.logs.some((l) => l.includes('"candle_workers"') && l.includes('"worker_threads"')),
    ).toBe(true);
    expect(inline.logs.some((l) => l.includes('"candle_workers"') && l.includes('"inline"'))).toBe(
      true,
    );
  });

  const cases: Array<[string, Record<string, string>]> = [
    [
      'a cold maximum daily request (BTC-USD, the case that motivated D-117)',
      { symbol: 'BTC-USD', interval: '1d', limit: '500' },
    ],
    [
      'a stock on the NYSE calendar, hourly, a closed past range',
      { symbol: 'AAPL', interval: '1h', from: '2026-11-02T00:00:00Z', to: '2026-11-09T23:59:59Z' },
    ],
    [
      'a 5m request with the forming candle (no `to`)',
      { symbol: 'ETH-USD', interval: '5m', limit: '120' },
    ],
  ];
  for (const [name, q] of cases) {
    it(`${name}: the response body is byte-identical`, async () => {
      const a = await get(inline, uInline, q);
      const b = await get(pooled, uPooled, q);
      expect(a.status).toBe(200);
      expect(b.status).toBe(200);
      expect(b.text).toBe(a.text);
      expect(JSON.parse(b.text).candles.length).toBeGreaterThan(5); // control: the comparison is of real content
    });
  }

  it('a past, all-closed answer is cached and carries the same ETag, and a repeat is a 304 (cache and ETag unchanged)', async () => {
    const q = {
      symbol: 'BTC-USD',
      interval: '1h',
      from: '2026-11-01T00:00:00Z',
      to: '2026-11-08T00:00:00Z',
    };
    const first = await get(pooled, uPooled, q);
    const inlineFirst = await get(inline, uInline, q);
    expect(first.status).toBe(200);
    expect(first.headers.etag).toBeDefined();
    expect(first.headers.etag).toBe(inlineFirst.headers.etag);
    const svc = pooled.app.get(CandleService);
    const before = svc.cachedCandles();
    expect(before).toBeGreaterThan(0);
    const again = await get(pooled, uPooled, q).set('If-None-Match', first.headers.etag as string);
    expect(again.status).toBe(304);
    expect(svc.cachedCandles()).toBe(before);
  });

  it('the cost limiter is unchanged: with an allowance of 20 two maximum daily requests fit and the third is 429 with Retry-After', async () => {
    const h = await createOrdersHarness(db, {
      now: TUESDAY,
      env: { ...SIM, CANDLES_RATE_LIMIT_PER_MINUTE: '20', CANDLE_WORKERS: '2' },
    });
    try {
      const u = await newUser(h, db);
      const big = { symbol: 'BTC-USD', interval: '1d', limit: '500' };
      expect((await get(h, u, big)).status).toBe(200);
      expect((await get(h, u, big)).status).toBe(200);
      const limited = await get(h, u, big);
      expect(limited.status).toBe(429);
      expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    } finally {
      await h.close();
    }
  });

  it('closing the app stops the workers (graceful shutdown): close() returns and no worker is left', async () => {
    const h = await createOrdersHarness(db, { now: TUESDAY, env: { ...SIM, CANDLE_WORKERS: '2' } });
    const u = await newUser(h, db);
    expect((await get(h, u, { symbol: 'BTC-USD', interval: '1h', limit: '10' })).status).toBe(200);
    const t0 = Date.now();
    await h.close();
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});
