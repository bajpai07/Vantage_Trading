// The point of D-117, measured (NOT a gate: it only runs with VANTAGE_BENCH=1, `pnpm bench:candle-workers`).
// While 5 cold maximum `1d` candle requests are always in flight, how long do `POST /v1/orders` and `GET /v1/quotes` take?
// The same script runs twice on the same machine: CANDLE_WORKERS=0 (inline: the old behaviour) and CANDLE_WORKERS=2.
// Requests go through the real Nest app over supertest in one process, so a blocked event loop shows up exactly as it would
// in the API. Nothing here changes behaviour; it prints p50, p95 and max in milliseconds.
import { createTestDatabase } from '@vantage/test-utils';
import type { TestDatabase } from '@vantage/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cookie } from '../../../testing/harness.js';
import type { Harness } from '../../../testing/harness.js';
import {
  OPEN_TIME,
  createOrdersHarness,
  newKey,
  newUser,
  placeOrder,
  setQuote,
} from '../../../testing/orders-kit.js';
import type { TestUser } from '../../../testing/orders-kit.js';

const enabled = process.env.VANTAGE_BENCH === '1';
const SIM = {
  MARKET_DATA_SOURCE: 'SIM',
  CRYPTO_FEED: 'sim',
  CANDLES_RATE_LIMIT_PER_MINUTE: '100000',
};
const report = (text: string): void => {
  process.stdout.write(`\n${text}\n`);
};
const pct = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] ?? 0;
};
const summary = (xs: number[]): string =>
  `n=${String(xs.length)} p50 ${pct(xs, 50).toFixed(1)} ms, p95 ${pct(xs, 95).toFixed(1)} ms, max ${Math.max(...xs).toFixed(1)} ms`;

let db: TestDatabase;
beforeAll(async () => {
  if (enabled) db = await createTestDatabase();
});
afterAll(async () => {
  if (enabled) await db.dispose();
});

async function timeIt(fn: () => Promise<unknown>): Promise<number> {
  const t0 = process.hrtime.bigint();
  await fn();
  return Number(process.hrtime.bigint() - t0) / 1e6;
}

async function measure(
  workers: string,
  concurrentCandles: number,
): Promise<{ orders: number[]; quotes: number[]; candlesDone: number }> {
  const h: Harness = await createOrdersHarness(db, {
    now: OPEN_TIME,
    env: { ...SIM, CANDLE_WORKERS: workers },
  });
  try {
    const u: TestUser = await newUser(h, db);
    await setQuote(h, 'AAPL', '189.95', '190.00');
    let candlesDone = 0;
    let n = 0;
    const orders: number[] = [];
    const quotes: number[] = [];
    // ten bursts: each starts `concurrentCandles` cold maximum 1d requests (no `to`, so none can come from the cache) and, while
    // they are in flight, times three orders and three quotes one after the other; then it waits for the burst to finish
    for (let burst = 0; burst < 10; burst += 1) {
      const inFlight = Array.from({ length: concurrentCandles }, async () => {
        n += 1;
        const res = await h.http
          .get(
            `/v1/market/candles?symbol=BTC-USD&interval=1d&limit=500&from=2026-01-0${String(1 + (n % 9))}T00:00:00Z`,
          )
          .set('Cookie', cookie(u.token));
        if (res.status === 200) candlesDone += 1;
      });
      // the request that goes first absorbs a blocked event loop, so the two kinds take turns at being first
      const placeOne = async (): Promise<void> => {
        orders.push(
          await timeIt(async () => {
            const r = await placeOrder(h, u, newKey(), {
              symbol: 'AAPL',
              side: 'BUY',
              type: 'MARKET',
              qty: '1',
              referencePrice: '190.00',
            });
            expect(r.status).toBe(201);
          }),
        );
      };
      const quoteOne = async (): Promise<void> => {
        quotes.push(
          await timeIt(async () => {
            const r = await h.http.get('/v1/quotes?symbols=AAPL').set('Cookie', cookie(u.token));
            expect(r.status).toBe(200);
          }),
        );
      };
      for (let i = 0; i < 3; i += 1) {
        if (burst % 2 === 0) {
          await placeOne();
          await quoteOne();
        } else {
          await quoteOne();
          await placeOne();
        }
      }
      await Promise.all(inFlight);
    }
    return { orders, quotes, candlesDone };
  } finally {
    await h.close();
  }
}

describe.skipIf(!enabled)(
  'D-117 measurement: orders and quotes under 5 concurrent cold 1d candle requests',
  () => {
    it('inline (CANDLE_WORKERS=0) and worker threads (CANDLE_WORKERS=2), same script, same machine', async () => {
      const idle = await measure('0', 0);
      report(`CANDLE_BENCH idle (no candle load)   orders ${summary(idle.orders)}`);
      report(`CANDLE_BENCH idle (no candle load)   quotes ${summary(idle.quotes)}`);
      const before = await measure('0', 5);
      report(`CANDLE_BENCH inline  (workers=0)     orders ${summary(before.orders)}`);
      report(
        `CANDLE_BENCH inline  (workers=0)     quotes ${summary(before.quotes)} | cold 1d answered meanwhile: ${String(before.candlesDone)}`,
      );
      const after = await measure('2', 5);
      report(`CANDLE_BENCH workers (workers=2)     orders ${summary(after.orders)}`);
      report(
        `CANDLE_BENCH workers (workers=2)     quotes ${summary(after.quotes)} | cold 1d answered meanwhile: ${String(after.candlesDone)}`,
      );
      expect(before.orders.length).toBe(30);
      expect(after.orders.length).toBe(30);
    }, 600_000);
  },
);
