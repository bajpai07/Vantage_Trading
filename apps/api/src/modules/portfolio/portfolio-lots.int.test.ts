// GET /v1/portfolio/lots (D-132): real Postgres, the real app, orders placed through the real order path.
import { createTestDatabase } from '@vantage/test-utils';
import type { TestDatabase } from '@vantage/test-utils';
import { OpenLotsResponse, PortfolioResponse } from '@vantage/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Harness } from '../../testing/harness.js';
import { cookie } from '../../testing/harness.js';
import { createOrdersHarness, newUser } from '../../testing/orders-kit.js';
import type { TestUser } from '../../testing/orders-kit.js';

const OPEN = '2026-11-10T15:00:00.000Z';

let db: TestDatabase;
let h: Harness;
beforeAll(async () => {
  db = await createTestDatabase();
  h = await createOrdersHarness(db, {
    now: OPEN,
    env: { MARKET_DATA_SOURCE: 'SIM', CRYPTO_FEED: 'sim' },
  });
});
afterAll(async () => {
  await h.close();
  await db.dispose();
});

const get = (u: TestUser, path: string) => h.http.get(path).set('Cookie', cookie(u.token));

async function order(u: TestUser, side: 'BUY' | 'SELL', qty: string): Promise<void> {
  const q = (await get(u, '/v1/quotes?symbols=BTC-USD')).body.quotes[0] as {
    bid: string;
    ask: string;
  };
  const res = await h.http
    .post('/v1/orders')
    .set('Cookie', cookie(u.token))
    .set('Origin', h.config.webOrigin)
    .set('Idempotency-Key', `lots-${String(Math.random()).slice(2, 14)}`)
    .send({
      symbol: 'BTC-USD',
      side,
      type: 'MARKET',
      qty,
      referencePrice: side === 'BUY' ? q.ask : q.bid,
    });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  expect(res.body.status).toBe('FILLED');
}

describe('GET /v1/portfolio/lots', () => {
  it('lists the open lots oldest first; a sale consumes the oldest; the costs add up to the portfolio cost basis', async () => {
    const u = await newUser(h, db);
    const empty = OpenLotsResponse.parse((await get(u, '/v1/portfolio/lots')).body);
    expect(empty).toEqual({ lots: [], truncated: false });

    await order(u, 'BUY', '0.002');
    await order(u, 'BUY', '0.003');
    const two = OpenLotsResponse.parse((await get(u, '/v1/portfolio/lots')).body);
    expect(two.lots.map((l) => l.qtyOpen)).toEqual(['0.002', '0.003']);

    await order(u, 'SELL', '0.0025'); // all of the first lot and a part of the second
    const one = OpenLotsResponse.parse((await get(u, '/v1/portfolio/lots')).body);
    expect(one.lots).toHaveLength(1);
    expect(one.lots[0]).toMatchObject({ symbol: 'BTC-USD', qtyOpen: '0.0025' });
    expect(one.lots[0]?.id).toBe(two.lots[1]?.id);
    const p = PortfolioResponse.parse((await get(u, '/v1/portfolio')).body);
    // one lot: its figures are the position's figures
    expect(one.lots[0]?.marketValue).toBe(p.positions[0]?.marketValue);
    expect(one.lots[0]?.unrealisedPnl).toBe(p.positions[0]?.unrealisedPnl);
    expect(one.lots[0]?.unrealisedPct).toBe(p.positions[0]?.unrealisedPct);
    expect(Number(one.lots[0]?.costRemaining)).toBe(Number(p.exact.costBasis)); // compared in the test only
  });

  it('is the session user only, and needs a session', async () => {
    const a = await newUser(h, db);
    const b = await newUser(h, db);
    await order(a, 'BUY', '0.001');
    expect(OpenLotsResponse.parse((await get(b, '/v1/portfolio/lots')).body).lots).toEqual([]);
    expect((await h.http.get('/v1/portfolio/lots')).status).toBe(401);
  });
});
